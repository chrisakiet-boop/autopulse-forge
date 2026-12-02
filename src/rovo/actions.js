const { kvs } = require("@forge/kvs");
const {
  utcNowIso,
  normalizeStage,
  normalizePartsStatus,
  defaultBayRecord,
  computeSlaAssessment,
  buildCustomerBrief,
} = require("../sla-engine");
const { fetchLiveJiraIssue, postJiraAuditComment, bayKey } = require("../resolvers/index");

async function getBayTelemetry(payload) {
  const issueKey = String(payload?.issueKey || "").trim().toUpperCase();
  if (!issueKey) {
    return { error: "Missing required input: issueKey (e.g., AUTO-12)." };
  }
  const [issue, stored] = await Promise.all([
    fetchLiveJiraIssue(issueKey),
    kvs.get(bayKey(issueKey)),
  ]);
  const bayRecord = stored ? { ...defaultBayRecord(issueKey), ...stored } : defaultBayRecord(issueKey);
  const sla = computeSlaAssessment(issue, bayRecord);

  return {
    issue,
    bayRecord,
    sla,
    dataSource: "Jira Cloud REST API v3 + Forge KVS",
    syncedAtUtc: utcNowIso(),
  };
}

async function logBayUpdate(payload) {
  const issueKey = String(payload?.issueKey || "").trim().toUpperCase();
  if (!issueKey) {
    return { error: "Missing required input: issueKey." };
  }

  const existing = (await kvs.get(bayKey(issueKey))) || defaultBayRecord(issueKey);
  const updated = {
    ...existing,
    issueKey,
    stage: normalizeStage(payload?.stage || existing.stage),
    partsStatus: payload?.partsStatus ? normalizePartsStatus(payload.partsStatus) : existing.partsStatus,
    bayNumber: payload?.bayNumber ? String(payload.bayNumber).trim().slice(0, 24) : existing.bayNumber,
    technicianNote: payload?.note ? String(payload.note).trim().slice(0, 400) : existing.technicianNote,
    updatedAtUtc: utcNowIso(),
    source: "Forge KVS (Updated via Rovo Agent)",
  };

  await kvs.set(bayKey(issueKey), updated);

  const auditComment = `[AutoPulse Rovo Agent · ${updated.updatedAtUtc}] Stage -> ${updated.stage} | Bay: ${updated.bayNumber} | Parts: ${updated.partsStatus} | Note: ${updated.technicianNote}`;
  await postJiraAuditComment(issueKey, auditComment);

  const issue = await fetchLiveJiraIssue(issueKey);
  const sla = computeSlaAssessment(issue, updated);

  return {
    status: "UPDATED_AND_LOGGED_TO_JIRA",
    issue,
    bayRecord: updated,
    sla,
    auditComment,
    dataSource: "Jira Cloud REST API v3 + Forge KVS",
  };
}

async function draftCustomerUpdate(payload) {
  const issueKey = String(payload?.issueKey || "").trim().toUpperCase();
  if (!issueKey) {
    return { error: "Missing required input: issueKey." };
  }
  const tone = String(payload?.tone || "concise").trim().toLowerCase();
  const [issue, stored] = await Promise.all([
    fetchLiveJiraIssue(issueKey),
    kvs.get(bayKey(issueKey)),
  ]);
  const bayRecord = stored ? { ...defaultBayRecord(issueKey), ...stored } : defaultBayRecord(issueKey);
  const sla = computeSlaAssessment(issue, bayRecord);
  const message = buildCustomerBrief(issue, bayRecord, sla, tone);

  return {
    issueKey,
    tone,
    message,
    sla,
    dataSource: "Jira Cloud REST API v3 + Forge KVS",
    generatedAtUtc: utcNowIso(),
  };
}

exports.getBayTelemetry = getBayTelemetry;
exports.logBayUpdate = logBayUpdate;
exports.draftCustomerUpdate = draftCustomerUpdate;
