const Resolver = require("@forge/resolver").default;
const api = require("@forge/api").default;
const { route } = require("@forge/api");
const { kvs } = require("@forge/kvs");
const {
  utcNowIso,
  normalizeStage,
  normalizePartsStatus,
  defaultBayRecord,
  computeSlaAssessment,
  buildCustomerBrief,
} = require("../sla-engine");

const resolver = new Resolver();

function bayKey(issueKey) {
  return `autopulse:bay:${issueKey}`;
}

async function fetchLiveJiraIssue(issueKey) {
  const res = await api.asApp().requestJira(
    route`/rest/api/3/issue/${issueKey}?fields=summary,status,priority,assignee,created,updated`
  );
  if (!res.ok) {
    throw new Error(`Jira API returned ${res.status} for ${issueKey}`);
  }
  const data = await res.json();
  const f = data.fields || {};
  return {
    key: data.key || issueKey,
    summary: f.summary || issueKey,
    status: f.status?.name || "Open",
    priority: f.priority?.name || "Medium",
    assignee: f.assignee?.displayName || "Unassigned",
    created: f.created || new Date().toISOString(),
    updated: f.updated || new Date().toISOString(),
  };
}

async function postJiraAuditComment(issueKey, text) {
  const body = {
    body: {
      type: "doc",
      version: 1,
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text }],
        },
      ],
    },
  };
  await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

resolver.define("getIssueBayState", async ({ context }) => {
  const issueKey = context?.extension?.issue?.key;
  if (!issueKey) throw new Error("Missing Jira issue key in Forge context.");

  const [issue, stored] = await Promise.all([
    fetchLiveJiraIssue(issueKey),
    kvs.get(bayKey(issueKey)),
  ]);

  const bayRecord = stored ? { ...defaultBayRecord(issueKey), ...stored } : defaultBayRecord(issueKey);
  const sla = computeSlaAssessment(issue, bayRecord);
  const customerBrief = buildCustomerBrief(issue, bayRecord, sla, "concise");

  return {
    issue,
    bayRecord,
    sla,
    customerBrief,
    dataSource: "Jira Cloud REST API v3 + Forge KVS",
    syncedAtUtc: utcNowIso(),
  };
});

resolver.define("saveIssueBayState", async ({ context, payload }) => {
  const issueKey = context?.extension?.issue?.key;
  if (!issueKey) throw new Error("Missing Jira issue key in Forge context.");

  const existing = (await kvs.get(bayKey(issueKey))) || defaultBayRecord(issueKey);
  const updated = {
    ...existing,
    issueKey,
    vehiclePlate: String(payload?.vehiclePlate || existing.vehiclePlate).trim().slice(0, 32) || "UNASSIGNED",
    servicePackage: String(payload?.servicePackage || existing.servicePackage).trim().slice(0, 120),
    bayNumber: String(payload?.bayNumber || existing.bayNumber).trim().slice(0, 24) || "BAY-01",
    stage: normalizeStage(payload?.stage || existing.stage),
    partsStatus: normalizePartsStatus(payload?.partsStatus || existing.partsStatus),
    warrantyClaim: Boolean(payload?.warrantyClaim),
    technicianNote: String(payload?.technicianNote || existing.technicianNote).trim().slice(0, 400),
    updatedAtUtc: utcNowIso(),
    source: "Forge KVS (App Storage)",
  };

  await kvs.set(bayKey(issueKey), updated);

  if (payload?.postAuditComment) {
    const auditLine = `[AutoPulse Forge · ${updated.updatedAtUtc}] Bay: ${updated.bayNumber} | Plate: ${updated.vehiclePlate} | Stage: ${updated.stage} | Parts: ${updated.partsStatus} | Note: ${updated.technicianNote}`;
    await postJiraAuditComment(issueKey, auditLine);
  }

  const issue = await fetchLiveJiraIssue(issueKey);
  const sla = computeSlaAssessment(issue, updated);
  const customerBrief = buildCustomerBrief(issue, updated, sla, "concise");

  return {
    issue,
    bayRecord: updated,
    sla,
    customerBrief,
    dataSource: "Jira Cloud REST API v3 + Forge KVS",
    syncedAtUtc: utcNowIso(),
  };
});

resolver.define("getWorkshopOverview", async ({ context }) => {
  const projectKey = context?.extension?.project?.key;
  if (!projectKey) throw new Error("Missing Jira project key in Forge context.");

  const jql = `project = "${projectKey}" ORDER BY updated DESC`;
  const res = await api.asApp().requestJira(
    route`/rest/api/3/search/jql?jql=${jql}&maxResults=20&fields=summary,status,priority,assignee,created,updated`
  );
  if (!res.ok) {
    throw new Error(`Jira search API returned ${res.status}`);
  }
  const data = await res.json();
  const issues = data.issues || [];

  const rows = await Promise.all(
    issues.map(async (raw) => {
      const f = raw.fields || {};
      const issue = {
        key: raw.key,
        summary: f.summary || raw.key,
        status: f.status?.name || "Open",
        priority: f.priority?.name || "Medium",
        assignee: f.assignee?.displayName || "Unassigned",
        created: f.created || new Date().toISOString(),
        updated: f.updated || new Date().toISOString(),
      };
      const stored = await kvs.get(bayKey(raw.key));
      const bayRecord = stored ? { ...defaultBayRecord(raw.key), ...stored } : defaultBayRecord(raw.key);
      const sla = computeSlaAssessment(issue, bayRecord);
      return { issue, bayRecord, sla };
    })
  );

  const metrics = {
    totalOrders: rows.length,
    atRiskCount: rows.filter((r) => r.sla.riskLevel === "AT_RISK").length,
    backorderedPartsCount: rows.filter((r) => r.bayRecord.partsStatus === "BACKORDERED").length,
    readyForHandoverCount: rows.filter((r) => r.bayRecord.stage === "READY_FOR_HANDOVER").length,
  };

  return {
    projectKey,
    metrics,
    rows,
    dataSource: "Jira Cloud REST API v3 (JQL) + Forge KVS",
    syncedAtUtc: utcNowIso(),
  };
});

exports.handler = resolver.getDefinitions();
exports.fetchLiveJiraIssue = fetchLiveJiraIssue;
exports.postJiraAuditComment = postJiraAuditComment;
exports.bayKey = bayKey;
