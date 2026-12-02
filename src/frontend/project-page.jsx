import React, { useEffect, useState } from "react";
import ForgeReconciler, {
  Badge,
  Box,
  Button,
  DynamicTable,
  Heading,
  Inline,
  Lozenge,
  SectionMessage,
  Spinner,
  Stack,
  Text,
} from "@forge/react";
import { invoke } from "@forge/bridge";

function riskAppearance(level) {
  if (level === "AT_RISK") return "removed";
  if (level === "WATCH") return "moved";
  if (level === "COMPLETED") return "success";
  return "inprogress";
}

const HEAD = {
  cells: [
    { key: "issue", content: "Order Key" },
    { key: "plate", content: "Vehicle Plate" },
    { key: "bay", content: "Bay" },
    { key: "stage", content: "Workshop Stage" },
    { key: "parts", content: "Parts" },
    { key: "sla", content: "SLA Risk" },
    { key: "elapsed", content: "Elapsed / Target" },
  ],
};

const WorkshopHub = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = () => {
    setLoading(true);
    setError("");
    invoke("getWorkshopOverview")
      .then((res) => setData(res))
      .catch((e) => setError(e?.message || "Failed to load workshop telemetry."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  if (loading && !data) {
    return (
      <Inline space="space.100" alignBlock="center">
        <Spinner size="medium" />
        <Text>Loading live Jira project workshop telemetry...</Text>
      </Inline>
    );
  }

  const rows = (data?.rows || []).map(({ issue, bayRecord, sla }) => ({
    key: issue.key,
    cells: [
      { key: "issue", content: `${issue.key} — ${issue.summary}` },
      { key: "plate", content: bayRecord.vehiclePlate },
      { key: "bay", content: bayRecord.bayNumber },
      { key: "stage", content: bayRecord.stage.replace(/_/g, " ") },
      { key: "parts", content: bayRecord.partsStatus.replace(/_/g, " ") },
      {
        key: "sla",
        content: (
          <Lozenge appearance={riskAppearance(sla.riskLevel)}>
            {sla.riskLevel} ({sla.riskScore})
          </Lozenge>
        ),
      },
      { key: "elapsed", content: `${sla.elapsedHours}h / ${sla.targetHours}h` },
    ],
  }));

  return (
    <Stack space="space.250">
      <Inline spread="space-between" alignBlock="center" shouldWrap>
        <Stack space="space.050">
          <Heading as="h1">AutoPulse Workshop Command Center</Heading>
          <Text>
            Live automotive service bay, parts readiness, and warranty SLA telemetry for Jira project {data?.projectKey || ""}.
          </Text>
        </Stack>
        <Button appearance="primary" onClick={load} isDisabled={loading}>
          {loading ? "Refreshing..." : "Refresh Live Telemetry"}
        </Button>
      </Inline>

      {error && (
        <SectionMessage appearance="error" title="Workshop Sync Error">
          <Text>{error}</Text>
        </SectionMessage>
      )}

      {data && (
        <>
          <Inline space="space.200" shouldWrap>
            <Box padding="space.150" backgroundColor="color.background.neutral">
              <Stack space="space.050">
                <Text>Active Orders</Text>
                <Badge appearance="primary">{data.metrics.totalOrders}</Badge>
              </Stack>
            </Box>
            <Box padding="space.150" backgroundColor="color.background.neutral">
              <Stack space="space.050">
                <Text>SLA At Risk</Text>
                <Badge appearance="removed">{data.metrics.atRiskCount}</Badge>
              </Stack>
            </Box>
            <Box padding="space.150" backgroundColor="color.background.neutral">
              <Stack space="space.050">
                <Text>Backordered Parts</Text>
                <Badge appearance="important">{data.metrics.backorderedPartsCount}</Badge>
              </Stack>
            </Box>
            <Box padding="space.150" backgroundColor="color.background.neutral">
              <Stack space="space.050">
                <Text>Ready for Handover</Text>
                <Badge appearance="added">{data.metrics.readyForHandoverCount}</Badge>
              </Stack>
            </Box>
          </Inline>

          <DynamicTable
            head={HEAD}
            rows={rows}
            emptyView="No service orders found in this Jira project yet. Create a Jira issue to start tracking vehicle bay SLA."
          />

          <Text>
            Source: {data.dataSource} · Last Updated: {data.syncedAtUtc} · Independent Codegeist 2026 app (not endorsed by Atlassian).
          </Text>
        </>
      )}
    </Stack>
  );
};

ForgeReconciler.render(<WorkshopHub />);
