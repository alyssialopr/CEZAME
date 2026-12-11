import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const DEFAULT_KEY_PATTERN = /\b([A-Z][A-Z0-9]+-\d+)\b/g;

/**
 * Extracts unique Jira issue keys from the given text.
 * If `projectKeys` is provided (e.g. "CEZ,KAN"), only keys matching those prefixes are returned.
 *
 * @param {string} text
 * @param {string} [projectKeys]
 * @returns {string[]}
 */
export function extractIssueKeys(text, projectKeys = "") {
  if (!text) return [];

  const allowedPrefixes = projectKeys
    .split(",")
    .map((p) => p.trim().toUpperCase())
    .filter(Boolean);

  const keys = new Set();
  for (const match of text.matchAll(DEFAULT_KEY_PATTERN)) {
    const key = match[1].toUpperCase();
    if (allowedPrefixes.length === 0) {
      keys.add(key);
      continue;
    }
    const prefix = key.split("-")[0];
    if (allowedPrefixes.includes(prefix)) {
      keys.add(key);
    }
  }
  return [...keys];
}

/**
 * Normalizes a Jira status name for case-insensitive comparison.
 *
 * @param {string} name
 * @returns {string}
 */
function normalizeStatus(name) {
  return (name ?? "").trim().toLowerCase();
}

/**
 * Finds the best matching transition for any of the target status names.
 *
 * @param {Array<{ id: string, name: string, to?: { name?: string } }>} transitions
 * @param {string[]} targetStatuses
 */
export function findTransition(transitions, targetStatuses) {
  const normalizedTargets = targetStatuses.map(normalizeStatus).filter(Boolean);
  for (const target of normalizedTargets) {
    const byDestination = transitions.find(
      (t) => normalizeStatus(t.to?.name) === target
    );
    if (byDestination) return byDestination;

    const byName = transitions.find((t) => normalizeStatus(t.name) === target);
    if (byName) return byName;
  }
  return null;
}

/**
 * Calls the Jira REST API v3 and parses JSON when present.
 *
 * @param {string} url
 * @param {RequestInit} options
 * @param {typeof fetch} fetchImpl
 */
async function jiraFetch(url, options, fetchImpl) {
  const response = await fetchImpl(url, options);
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    const error = new Error(
      `Jira API ${options.method ?? "GET"} ${url} failed (${response.status}): ${body}`
    );
    error.status = response.status;
    throw error;
  }
  if (response.status === 204) return null;
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

/**
 * Transitions a single Jira issue to one of the target statuses.
 *
 * @param {object} params
 * @param {string} params.issueKey
 * @param {string[]} params.targetStatuses
 * @param {string[]} [params.skipIfStatuses]
 * @param {string} params.baseUrl
 * @param {string} params.authHeader
 * @param {typeof fetch} [params.fetchImpl]
 * @returns {Promise<{ issueKey: string, outcome: string, detail: string }>}
 */
export async function transitionIssue({
  issueKey,
  targetStatuses,
  skipIfStatuses = [],
  baseUrl,
  authHeader,
  fetchImpl = fetch,
}) {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const headers = {
    Authorization: authHeader,
    Accept: "application/json",
    "Content-Type": "application/json",
  };

  let issue;
  try {
    issue = await jiraFetch(
      `${cleanBase}/rest/api/3/issue/${encodeURIComponent(issueKey)}?fields=status`,
      { method: "GET", headers },
      fetchImpl
    );
  } catch (err) {
    if (err.status === 404) {
      return {
        issueKey,
        outcome: "skipped",
        detail: "Ticket introuvable sur Jira (404)",
      };
    }
    throw err;
  }

  const currentStatus = issue?.fields?.status?.name ?? "";
  const normalizedCurrent = normalizeStatus(currentStatus);

  if (targetStatuses.some((s) => normalizeStatus(s) === normalizedCurrent)) {
    return {
      issueKey,
      outcome: "unchanged",
      detail: `Déjà en "${currentStatus}"`,
    };
  }

  if (skipIfStatuses.some((s) => normalizeStatus(s) === normalizedCurrent)) {
    return {
      issueKey,
      outcome: "skipped",
      detail: `Ignoré car déjà en "${currentStatus}"`,
    };
  }

  const transitionsData = await jiraFetch(
    `${cleanBase}/rest/api/3/issue/${encodeURIComponent(issueKey)}/transitions`,
    { method: "GET", headers },
    fetchImpl
  );

  const transitions = transitionsData?.transitions ?? [];
  const match = findTransition(transitions, targetStatuses);

  if (!match) {
    const available = transitions
      .map((t) => t.to?.name || t.name)
      .filter(Boolean)
      .join(", ");
    return {
      issueKey,
      outcome: "skipped",
      detail: `Aucune transition vers [${targetStatuses.join(", ")}] depuis "${currentStatus}" (disponibles : ${available || "aucune"})`,
    };
  }

  await jiraFetch(
    `${cleanBase}/rest/api/3/issue/${encodeURIComponent(issueKey)}/transitions`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({ transition: { id: match.id } }),
    },
    fetchImpl
  );

  const destination = match.to?.name || match.name;
  return {
    issueKey,
    outcome: "transitioned",
    detail: `"${currentStatus}" -> "${destination}"`,
  };
}

function appendSummary(lines) {
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (!summaryPath) return;
  appendFileSync(summaryPath, `${lines.join("\n")}\n`, "utf8");
}

export async function runTransitions({
  sourceText,
  targetStatusRaw,
  skipStatusesRaw = "",
  projectKeys = "",
  baseUrl = process.env.JIRA_BASE_URL?.trim(),
  userEmail = process.env.JIRA_USER_EMAIL?.trim(),
  apiToken = process.env.JIRA_API_TOKEN?.trim(),
  fetchImpl = fetch,
}) {
  if (!targetStatusRaw) {
    throw new Error("JIRA_TARGET_STATUS est requis.");
  }

  const issueKeys = extractIssueKeys(sourceText, projectKeys);
  if (issueKeys.length === 0) {
    console.log("Aucun ticket Jira détecté dans les messages fournis.");
    appendSummary([
      `### Jira Automation (${targetStatusRaw})`,
      "Aucun ticket Jira détecté.",
    ]);
    return [];
  }

  if (!baseUrl || !userEmail || !apiToken) {
    console.warn(
      `Tickets détectés (${issueKeys.join(", ")}), mais les secrets Jira (JIRA_BASE_URL, JIRA_USER_EMAIL, JIRA_API_TOKEN) ne sont pas configurés.`
    );
    appendSummary([
      `### Jira Automation (${targetStatusRaw})`,
      `Secrets Jira manquants — tickets détectés : ${issueKeys.join(", ")}.`,
    ]);
    return [];
  }

  const authHeader = `Basic ${Buffer.from(`${userEmail}:${apiToken}`).toString("base64")}`;
  const targetStatuses = targetStatusRaw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const skipIfStatuses = skipStatusesRaw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const results = [];
  for (const issueKey of issueKeys) {
    try {
      const res = await transitionIssue({
        issueKey,
        targetStatuses,
        skipIfStatuses,
        baseUrl,
        authHeader,
        fetchImpl,
      });
      results.push(res);
      console.log(`[${res.issueKey}] (${res.outcome}) ${res.detail}`);
    } catch (err) {
      console.warn(`[${issueKey}] Erreur Jira : ${err.message}`);
      results.push({
        issueKey,
        outcome: "error",
        detail: err.message,
      });
    }
  }

  const summaryRows = results.map(
    (r) => `- **${r.issueKey}** (${r.outcome}) : ${r.detail}`
  );
  appendSummary([`### Jira Automation (${targetStatusRaw})`, ...summaryRows]);
  return results;
}

async function main() {
  const targetStatusRaw = process.env.JIRA_TARGET_STATUS?.trim();
  if (!targetStatusRaw) {
    console.error("JIRA_TARGET_STATUS est requis.");
    process.exitCode = 1;
    return;
  }

  await runTransitions({
    sourceText: process.env.JIRA_SOURCE_TEXT ?? "",
    targetStatusRaw,
    skipStatusesRaw: process.env.JIRA_SKIP_STATUSES?.trim() ?? "",
    projectKeys: process.env.JIRA_PROJECT_KEY?.trim() ?? "",
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
