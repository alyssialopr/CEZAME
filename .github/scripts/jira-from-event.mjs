import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { runTransitions } from "./jira-transition.mjs";

function runGitLog(range) {
  try {
    return execFileSync("git", ["log", range, "--format=%s%n%b"], {
      encoding: "utf8",
    });
  } catch {
    return "";
  }
}

async function fetchAllPrCommits(repository, prNumber, token) {
  if (!repository || !prNumber || !token) return [];
  const messages = [];
  let page = 1;

  while (true) {
    const url = `https://api.github.com/repos/${repository}/pulls/${prNumber}/commits?per_page=100&page=${page}`;
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "cezame-jira-automation",
      },
    });
    if (!res.ok) {
      console.warn(`GitHub API PR commits failed (${res.status})`);
      break;
    }
    const items = await res.json();
    if (!Array.isArray(items) || items.length === 0) break;
    for (const item of items) {
      if (item?.commit?.message) messages.push(item.commit.message);
    }
    if (items.length < 100) break;
    page += 1;
  }

  return messages;
}

async function collectSourceText() {
  const eventPath = process.env.GITHUB_EVENT_PATH;
  const eventName = process.env.GITHUB_EVENT_NAME;
  if (!eventPath) return process.env.JIRA_SOURCE_TEXT ?? "";

  const event = JSON.parse(readFileSync(eventPath, "utf8"));
  const parts = [];

  if (eventName === "pull_request" && event.pull_request) {
    const pr = event.pull_request;
    parts.push(pr.title ?? "", pr.body ?? "", pr.head?.ref ?? "");

    const apiCommits = await fetchAllPrCommits(
      process.env.GITHUB_REPOSITORY,
      pr.number,
      process.env.GITHUB_TOKEN
    );
    parts.push(...apiCommits);

    if (pr.base?.sha && pr.head?.sha) {
      parts.push(runGitLog(`${pr.base.sha}..${pr.head.sha}`));
    }
  } else if (eventName === "push") {
    for (const commit of event.commits ?? []) {
      if (commit?.message) parts.push(commit.message);
    }

    const before = event.before ?? "";
    const after = event.after ?? "";
    const isZeroSha = /^0+$/.test(before);
    if (after && !isZeroSha) {
      parts.push(runGitLog(`${before}..${after}`));
    } else if (after && isZeroSha) {
      parts.push(runGitLog(`origin/main..${after}`));
    }
  }

  return parts.filter(Boolean).join("\n");
}

const targetStatusRaw = process.env.JIRA_TARGET_STATUS?.trim();
if (!targetStatusRaw) {
  console.error("JIRA_TARGET_STATUS est requis.");
  process.exit(1);
}

const sourceText = await collectSourceText();
await runTransitions({
  sourceText,
  targetStatusRaw,
  skipStatusesRaw: process.env.JIRA_SKIP_STATUSES?.trim() ?? "",
  projectKeys: process.env.JIRA_PROJECT_KEY?.trim() ?? "",
});
