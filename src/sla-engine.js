// AutoPulse Forge — Pure Domain Engine for Automotive Workshop SLA & Bay Telemetry
// Zero external dependencies; 100% unit-testable with Node 22 built-in test runner.

const VALID_STAGES = [
  "INTAKE",
  "DIAGNOSTICS",
  "IN_BAY",
  "QC_INSPECTION",
  "READY_FOR_HANDOVER",
];

const VALID_PARTS = ["IN_STOCK", "ORDERED", "BACKORDERED", "INSTALLED"];

const STAGE_PROGRESS = {
  INTAKE: 15,
  DIAGNOSTICS: 35,
  IN_BAY: 65,
  QC_INSPECTION: 85,
  READY_FOR_HANDOVER: 100,
};

const DEFAULT_SLA_HOURS = {
  Highest: 4,
  High: 8,
  Medium: 24,
  Low: 48,
  Lowest: 72,
};

function utcNowIso() {
  return new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

function normalizeStage(stage) {
  const s = String(stage || "INTAKE").trim().toUpperCase();
  return VALID_STAGES.includes(s) ? s : "INTAKE";
}

function normalizePartsStatus(partsStatus) {
  const p = String(partsStatus || "IN_STOCK").trim().toUpperCase();
  return VALID_PARTS.includes(p) ? p : "IN_STOCK";
}

function defaultBayRecord(issueKey) {
  return {
    issueKey,
    vehiclePlate: "UNASSIGNED",
    servicePackage: "General Service & Multi-Point Inspection",
    bayNumber: "BAY-01",
    stage: "INTAKE",
    partsStatus: "IN_STOCK",
    warrantyClaim: false,
    technicianNote: "Vehicle logged in Jira; awaiting initial bay check-in.",
    updatedAtUtc: utcNowIso(),
    source: "Forge KVS (App Storage)",
  };
}

/**
 * Computes real-time Service Bay SLA risk from actual Jira issue timestamps + Forge KVS state.
 * @param {object} issue - Live Jira issue fields ({ created, priority, status })
 * @param {object} bayRecord - Forge KVS bay record
 * @param {number} [nowMs] - Optional deterministic timestamp for unit tests
 */
function computeSlaAssessment(issue, bayRecord, nowMs = Date.now()) {
  const createdMs = issue?.created ? Date.parse(issue.created) : nowMs;
  const elapsedHours = Math.max(0, (nowMs - (Number.isNaN(createdMs) ? nowMs : createdMs)) / 3600000);
  const priorityName = issue?.priority || "Medium";
  const targetHours = DEFAULT_SLA_HOURS[priorityName] || 24;
  const stage = normalizeStage(bayRecord?.stage);
  const partsStatus = normalizePartsStatus(bayRecord?.partsStatus);

  let riskScore = Math.round((elapsedHours / targetHours) * 70);
  if (partsStatus === "BACKORDERED") riskScore += 30;
  else if (partsStatus === "ORDERED") riskScore += 12;
  if (bayRecord?.warrantyClaim) riskScore += 10;
  if (stage === "READY_FOR_HANDOVER") riskScore = 0;

  riskScore = Math.max(0, Math.min(100, riskScore));

  let riskLevel = "ON_TRACK";
  if (stage === "READY_FOR_HANDOVER") riskLevel = "COMPLETED";
  else if (riskScore >= 75) riskLevel = "AT_RISK";
  else if (riskScore >= 45) riskLevel = "WATCH";

  return {
    elapsedHours: Number(elapsedHours.toFixed(1)),
    targetHours,
    progressPct: STAGE_PROGRESS[stage] || 15,
    riskScore,
    riskLevel,
    evaluatedAtUtc: new Date(nowMs).toISOString().replace("T", " ").slice(0, 19) + " UTC",
  };
}

/**
 * Formats a factual customer handover/status update strictly grounded in live Jira & Forge KVS fields.
 */
function buildCustomerBrief(issue, bayRecord, sla, tone = "concise") {
  const stageLabel = normalizeStage(bayRecord.stage).replace(/_/g, " ");
  const partsLabel = normalizePartsStatus(bayRecord.partsStatus).replace(/_/g, " ");
  const header =
    tone === "escalation"
      ? `[PRIORITY WORKSHOP UPDATE · ${issue.key}]`
      : `[AUTOPULSE SERVICE UPDATE · ${issue.key}]`;

  const lines = [
    header,
    `Vehicle / Plate: ${bayRecord.vehiclePlate || "UNASSIGNED"} | Service Bay: ${bayRecord.bayNumber}`,
    `Service Order: ${issue.summary || issue.key}`,
    `Current Stage: ${stageLabel} (${sla.progressPct}% complete) | Parts Status: ${partsLabel}`,
    `Warranty Claim: ${bayRecord.warrantyClaim ? "Yes (documented in Jira)" : "Standard Service"}`,
    `SLA Status: ${sla.riskLevel} (${sla.elapsedHours}h elapsed vs ${sla.targetHours}h target)`,
  ];

  if (bayRecord.partsStatus === "BACKORDERED") {
    lines.push("Action Needed: Required replacement part is currently backordered; our advisor will confirm the supplier delivery window before proceeding.");
  } else if (bayRecord.stage === "READY_FOR_HANDOVER") {
    lines.push("Next Step: Final quality inspection is complete. Your vehicle is ready for handover at the service reception desk.");
  } else {
    lines.push("Next Step: Our technician team is actively working on your vehicle and will notify you immediately once quality inspection finishes.");
  }

  lines.push(`Verified Source: Jira Cloud REST API v3 + Forge KVS · Timestamp: ${sla.evaluatedAtUtc}`);
  return lines.join("\n");
}

module.exports = {
  VALID_STAGES,
  VALID_PARTS,
  STAGE_PROGRESS,
  DEFAULT_SLA_HOURS,
  utcNowIso,
  normalizeStage,
  normalizePartsStatus,
  defaultBayRecord,
  computeSlaAssessment,
  buildCustomerBrief,
};
