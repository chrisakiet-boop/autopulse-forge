const test = require("node:test");
const assert = require("node:assert/strict");
const {
  normalizeStage,
  normalizePartsStatus,
  defaultBayRecord,
  computeSlaAssessment,
  buildCustomerBrief,
} = require("../src/sla-engine");

test("normalizeStage falls back to INTAKE for invalid inputs", () => {
  assert.equal(normalizeStage("qc_inspection"), "QC_INSPECTION");
  assert.equal(normalizeStage("UNKNOWN_STAGE"), "INTAKE");
});

test("normalizePartsStatus enforces allowed inventory states", () => {
  assert.equal(normalizePartsStatus("backordered"), "BACKORDERED");
  assert.equal(normalizePartsStatus("random"), "IN_STOCK");
});

test("computeSlaAssessment flags AT_RISK when high-priority order has backordered parts", () => {
  const nowMs = Date.parse("2026-12-02T12:00:00Z");
  const issue = {
    key: "AUTO-101",
    summary: "Brake caliper warranty replacement",
    priority: "High",
    created: "2026-12-02T06:00:00Z", // 6h elapsed vs 8h target
  };
  const bay = {
    ...defaultBayRecord("AUTO-101"),
    stage: "IN_BAY",
    partsStatus: "BACKORDERED",
    warrantyClaim: true,
  };

  const sla = computeSlaAssessment(issue, bay, nowMs);
  assert.equal(sla.elapsedHours, 6);
  assert.equal(sla.targetHours, 8);
  assert.equal(sla.riskLevel, "AT_RISK");
  assert.ok(sla.riskScore >= 75);
});

test("computeSlaAssessment returns COMPLETED with 0 risk when READY_FOR_HANDOVER", () => {
  const nowMs = Date.parse("2026-12-02T12:00:00Z");
  const issue = { key: "AUTO-102", priority: "Highest", created: "2026-12-01T00:00:00Z" };
  const bay = { ...defaultBayRecord("AUTO-102"), stage: "READY_FOR_HANDOVER", partsStatus: "INSTALLED" };

  const sla = computeSlaAssessment(issue, bay, nowMs);
  assert.equal(sla.riskLevel, "COMPLETED");
  assert.equal(sla.riskScore, 0);
  assert.equal(sla.progressPct, 100);
});

test("buildCustomerBrief includes verified source and exact UTC timestamp", () => {
  const nowMs = Date.parse("2026-12-02T12:00:00Z");
  const issue = { key: "AUTO-103", summary: "40k Maintenance", priority: "Medium", created: "2026-12-02T10:00:00Z" };
  const bay = { ...defaultBayRecord("AUTO-103"), vehiclePlate: "51K-990.12", bayNumber: "BAY-02", stage: "IN_BAY" };
  const sla = computeSlaAssessment(issue, bay, nowMs);
  const brief = buildCustomerBrief(issue, bay, sla, "concise");

  assert.match(brief, /51K-990\.12/);
  assert.match(brief, /Jira Cloud REST API v3 \+ Forge KVS/);
  assert.match(brief, /2026-12-02 12:00:00 UTC/);
});
