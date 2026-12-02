import React, { useEffect, useState } from "react";
import ForgeReconciler, {
  Badge,
  Box,
  Button,
  CodeBlock,
  Heading,
  Inline,
  Lozenge,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Text,
  Textfield,
  Toggle,
} from "@forge/react";
import { invoke } from "@forge/bridge";

const STAGE_OPTIONS = [
  { label: "1. Intake Check-In", value: "INTAKE" },
  { label: "2. Diagnostics", value: "DIAGNOSTICS" },
  { label: "3. In Service Bay", value: "IN_BAY" },
  { label: "4. Quality Control (QC)", value: "QC_INSPECTION" },
  { label: "5. Ready for Handover", value: "READY_FOR_HANDOVER" },
];

const PARTS_OPTIONS = [
  { label: "In Stock", value: "IN_STOCK" },
  { label: "Ordered", value: "ORDERED" },
  { label: "Backordered (SLA Risk)", value: "BACKORDERED" },
  { label: "Installed", value: "INSTALLED" },
];

const BAY_OPTIONS = [
  { label: "BAY-01 (Express)", value: "BAY-01" },
  { label: "BAY-02 (Mechanical)", value: "BAY-02" },
  { label: "BAY-03 (Electrical / EV)", value: "BAY-03" },
  { label: "DETAIL-01 (PPF & Ceramic)", value: "DETAIL-01" },
  { label: "QC-LANE (Final Inspection)", value: "QC-LANE" },
];

function riskAppearance(level) {
  if (level === "AT_RISK") return "removed";
  if (level === "WATCH") return "moved";
  if (level === "COMPLETED") return "success";
  return "inprogress";
}

const App = () => {
  const [data, setData] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  const [vehiclePlate, setVehiclePlate] = useState("");
  const [servicePackage, setServicePackage] = useState("");
  const [bayNumber, setBayNumber] = useState("BAY-01");
  const [stage, setStage] = useState("INTAKE");
  const [partsStatus, setPartsStatus] = useState("IN_STOCK");
  const [warrantyClaim, setWarrantyClaim] = useState(false);
  const [technicianNote, setTechnicianNote] = useState("");
  const [postAuditComment, setPostAuditComment] = useState(true);

  const hydrate = (res) => {
    setData(res);
    setVehiclePlate(res.bayRecord.vehiclePlate || "");
    setServicePackage(res.bayRecord.servicePackage || "");
    setBayNumber(res.bayRecord.bayNumber || "BAY-01");
    setStage(res.bayRecord.stage || "INTAKE");
    setPartsStatus(res.bayRecord.partsStatus || "IN_STOCK");
    setWarrantyClaim(Boolean(res.bayRecord.warrantyClaim));
    setTechnicianNote(res.bayRecord.technicianNote || "");
  };

  useEffect(() => {
    invoke("getIssueBayState")
      .then(hydrate)
      .catch((e) => setError(e?.message || "Failed to load Jira bay state."));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setError("");
    setSavedMsg("");
    try {
      const res = await invoke("saveIssueBayState", {
        vehiclePlate,
        servicePackage,
        bayNumber,
        stage,
        partsStatus,
        warrantyClaim,
        technicianNote,
        postAuditComment,
      });
      hydrate(res);
      setSavedMsg(`Saved to Forge KVS${postAuditComment ? " & logged Jira audit comment" : ""} at ${res.syncedAtUtc}`);
    } catch (e) {
      setError(e?.message || "Failed to save bay telemetry.");
    } finally {
      setSaving(false);
    }
  };

  if (!data && !error) {
    return (
      <Inline space="space.100" alignBlock="center">
        <Spinner size="small" />
        <Text>Loading live Jira &amp; Forge KVS bay telemetry...</Text>
      </Inline>
    );
  }

  return (
    <Stack space="space.200">
      {error && (
        <SectionMessage appearance="error" title="Telemetry Sync Error">
          <Text>{error}</Text>
        </SectionMessage>
      )}
      {savedMsg && (
        <SectionMessage appearance="success" title="Bay Record Synchronized">
          <Text>{savedMsg}</Text>
        </SectionMessage>
      )}

      {data && (
        <>
          <Inline spread="space-between" alignBlock="center" shouldWrap>
            <Inline space="space.100" alignBlock="center" shouldWrap>
              <Heading as="h3">AutoPulse Service Bay · {data.issue.key}</Heading>
              <Lozenge appearance={riskAppearance(data.sla.riskLevel)}>
                {data.sla.riskLevel} ({data.sla.riskScore}/100)
              </Lozenge>
              <Badge appearance="primary">{data.sla.progressPct}%</Badge>
            </Inline>
            <Text>
              Elapsed: {data.sla.elapsedHours}h / {data.sla.targetHours}h SLA ({data.issue.priority})
            </Text>
          </Inline>

          <Box padding="space.150" backgroundColor="color.background.neutral">
            <Stack space="space.100">
              <Inline space="space.150" shouldWrap>
                <Box>
                  <Text>Vehicle Plate / VIN</Text>
                  <Textfield
                    value={vehiclePlate}
                    onChange={(e) => setVehiclePlate(e.target.value)}
                    placeholder="e.g., 51K-882.19"
                  />
                </Box>
                <Box>
                  <Text>Service Package</Text>
                  <Textfield
                    value={servicePackage}
                    onChange={(e) => setServicePackage(e.target.value)}
                    placeholder="e.g., 40,000km Maintenance + PPF"
                  />
                </Box>
              </Inline>

              <Inline space="space.150" shouldWrap>
                <Box>
                  <Text>Workshop Stage</Text>
                  <Select
                    options={STAGE_OPTIONS}
                    value={STAGE_OPTIONS.find((o) => o.value === stage)}
                    onChange={(opt) => setStage(opt.value)}
                  />
                </Box>
                <Box>
                  <Text>Assigned Bay</Text>
                  <Select
                    options={BAY_OPTIONS}
                    value={BAY_OPTIONS.find((o) => o.value === bayNumber) || BAY_OPTIONS[0]}
                    onChange={(opt) => setBayNumber(opt.value)}
                  />
                </Box>
                <Box>
                  <Text>Parts Readiness</Text>
                  <Select
                    options={PARTS_OPTIONS}
                    value={PARTS_OPTIONS.find((o) => o.value === partsStatus)}
                    onChange={(opt) => setPartsStatus(opt.value)}
                  />
                </Box>
              </Inline>

              <Text>Technician / Advisor Note</Text>
              <Textfield
                value={technicianNote}
                onChange={(e) => setTechnicianNote(e.target.value)}
                placeholder="Diagnostics findings or handover readiness note..."
              />

              <Inline space="space.200" alignBlock="center" shouldWrap>
                <Inline space="space.075" alignBlock="center">
                  <Toggle
                    isChecked={warrantyClaim}
                    onChange={() => setWarrantyClaim((v) => !v)}
                  />
                  <Text>Warranty Claim (+10 SLA priority)</Text>
                </Inline>
                <Inline space="space.075" alignBlock="center">
                  <Toggle
                    isChecked={postAuditComment}
                    onChange={() => setPostAuditComment((v) => !v)}
                  />
                  <Text>Post audit trail comment to Jira</Text>
                </Inline>
              </Inline>

              <Inline space="space.100">
                <Button appearance="primary" onClick={handleSave} isDisabled={saving}>
                  {saving ? "Syncing..." : "Save Bay Update"}
                </Button>
              </Inline>
            </Stack>
          </Box>

          <Stack space="space.075">
            <Heading as="h4">Verified Customer Status Brief (Ready to Share)</Heading>
            <CodeBlock text={data.customerBrief} />
          </Stack>

          <Text>
            Source: {data.dataSource} · Last Synced: {data.syncedAtUtc} · Tip: Open Rovo and ask "AutoPulse Service Advisor" to inspect or update {data.issue.key}.
          </Text>
        </>
      )}
    </Stack>
  );
};

ForgeReconciler.render(<App />);
