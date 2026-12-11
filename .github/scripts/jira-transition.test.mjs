import test from "node:test";
import assert from "node:assert/strict";
import {
  extractIssueKeys,
  findTransition,
  transitionIssue,
} from "./jira-transition.mjs";

test("extractIssueKeys extracts unique keys across commits", () => {
  const text = `
    feat(auth): [KAN-12] add login
    fix(auth): KAN-12 typo and CEZ-45 redirect
    chore: CEZ-45 cleanup
  `;
  assert.deepEqual(extractIssueKeys(text), ["KAN-12", "CEZ-45"]);
});

test("extractIssueKeys filters by projectKeys when provided", () => {
  const text = "KAN-12 CEZ-45 OTHER-99";
  assert.deepEqual(extractIssueKeys(text, "CEZ, KAN"), ["KAN-12", "CEZ-45"]);
  assert.deepEqual(extractIssueKeys(text, "CEZ"), ["CEZ-45"]);
});

test("findTransition matches destination status name case-insensitively", () => {
  const transitions = [
    { id: "11", name: "Start Progress", to: { name: "In Progress" } },
    { id: "21", name: "Send to Review", to: { name: "In Review" } },
    { id: "31", name: "Complete", to: { name: "Done" } },
  ];

  assert.equal(findTransition(transitions, ["in review"])?.id, "21");
  assert.equal(findTransition(transitions, ["Done"])?.id, "31");
  assert.equal(findTransition(transitions, ["Unknown"]), null);
});

test("transitionIssue moves issue from In Progress to In Review", async () => {
  const calls = [];
  const mockFetch = async (url, options) => {
    calls.push({ url, method: options.method, body: options.body });
    if (url.endsWith("?fields=status")) {
      return new Response(
        JSON.stringify({ fields: { status: { name: "In Progress" } } }),
        { status: 200 }
      );
    }
    if (url.endsWith("/transitions") && options.method === "GET") {
      return new Response(
        JSON.stringify({
          transitions: [
            { id: "21", name: "Review", to: { name: "In Review" } },
            { id: "31", name: "Done", to: { name: "Done" } },
          ],
        }),
        { status: 200 }
      );
    }
    if (url.endsWith("/transitions") && options.method === "POST") {
      return new Response(null, { status: 204 });
    }
    return new Response("Unexpected", { status: 500 });
  };

  const result = await transitionIssue({
    issueKey: "CEZ-123",
    targetStatuses: ["In Review"],
    skipIfStatuses: ["Done"],
    baseUrl: "https://example.atlassian.net",
    authHeader: "Basic dGVzdDp0b2tlbg==",
    fetchImpl: mockFetch,
  });

  assert.equal(result.outcome, "transitioned");
  assert.equal(calls.length, 3);
  assert.equal(JSON.parse(calls[2].body).transition.id, "21");
});

test("transitionIssue skips downgrade when issue is already Done", async () => {
  const mockFetch = async () =>
    new Response(
      JSON.stringify({ fields: { status: { name: "Done" } } }),
      { status: 200 }
    );

  const result = await transitionIssue({
    issueKey: "KAN-42",
    targetStatuses: ["In Review"],
    skipIfStatuses: ["Done"],
    baseUrl: "https://example.atlassian.net",
    authHeader: "Basic dGVzdDp0b2tlbg==",
    fetchImpl: mockFetch,
  });

  assert.equal(result.outcome, "skipped");
  assert.match(result.detail, /Done/);
});
