# AutoPulse Forge — Automotive Service Bay, Warranty SLA & Rovo AI Service Advisor

**Atlassian Codegeist 2026 Submission** · Category: **Apps for Specialized Industries** · Bonus Track: **Best Agents (Rovo)** · **Runs on Atlassian Eligible (`v2.0.0`)**

> **One-Click Judge Installation Link (Production Jira Cloud):**  
> [Install AutoPulse Forge onto any Jira Cloud site](https://developer.atlassian.com/console/install/fa4e882e-9a16-41cb-9112-7174a89e2a01?signature=AYABeNizNr5uejYV2ovFPW04aEgAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBBdxBwNwCFa1CGt4lGmFhlAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDPffypz%2FbVxwRKdTXwIBEIA7lbnUWqstbH%2FabMxxusWgGLbw6%2BsqbDWXAj3bN%2F6pV%2BaBEErLAg%2F80LUIoiANKgKZDLJXiH7F82inmhYAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgH8BxKeAaYdBH2vGGaQJRZjAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMD0fAxLXOsduh4rNFAgEQgDvzuPBbVmccwLi08xxikxGBum1IrpPoFSyzICLNEWhBTPmAZMbla0jAJsW2VN3WJt7ArbiUfUs%2BJC2lcQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAY3j9B13Jm0JE3AB%2BxMuPwIAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzWNA6WpBoF%2Fag2KG8CARCAO3%2BWYknYgrT3SKlII3PizdQU9SVOlwoATAuSNkTNcXf457YVH%2BTVi3bBVmaOw9dFap4OoTaGoFwjeY5fAgAAAAAMAAAQAAAAAAAAAAAAAAAAAFg9QF%2BhHniyMUtYe3SgOzn%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJqvTN2zH26Uai1hwcs%2BcJd6tVmwRQulfslzBwprtjy1KG2%2FImijSUjSXciJDeqNy%2F4%2FEz5FOvGgMJzU2uweAqPEO8%3D&product=jira)  
> **App ID:** `ari:cloud:ecosystem::app/fa4e882e-9a16-41cb-9112-7174a89e2a01` · **Distribution:** Sharing with anyone · **Zero external egress (`Runs on Atlassian`)**

## The Real-World Problem
Automotive service centers, EV repair workshops, and detailing studios handle dozens of active vehicles across mechanical, electrical, PPF/ceramic, and QC bays every day. When service orders sit in disconnected spreadsheets and chat threads, advisors miss warranty SLA windows, parts backorders go unnoticed until pickup time, and customers receive vague ETAs.

**AutoPulse Forge** turns **Jira Cloud + Atlassian Rovo** into a unified automotive workshop command center—built 100% natively on **Atlassian Forge** (`nodejs22.x`, UI Kit 2 `@forge/react`, `@forge/api`, `@forge/kvs`, and `rovo:agent`).

---

## How AutoPulse Uses Connected Atlassian Context (Forge + Rovo)
Every module in [`manifest.yml`](./manifest.yml) operates strictly on live Atlassian context with explicit data attribution and UTC timestamps:

1. **Jira Issue Panel (`jira:issuePanel` → [`src/frontend/issue-panel.jsx`](./src/frontend/issue-panel.jsx)):**
   - Reads live Jira issue metadata (`key`, `summary`, `status`, `priority`, `assignee`, `created`, `updated`) via Jira Cloud REST API v3.
   - Persists vehicle plate/VIN, service bay (`BAY-01` through `QC-LANE`), 5-stage workshop lifecycle (`INTAKE` → `READY_FOR_HANDOVER`), parts readiness, and warranty flag in **Forge KVS** ([`src/resolvers/index.js`](./src/resolvers/index.js)).
   - Computes real-time SLA risk ([`src/sla-engine.js`](./src/sla-engine.js)) and optionally writes a timestamped ADF audit comment directly to the Jira issue.
2. **Jira Project Command Center (`jira:projectPage` → [`src/frontend/project-page.jsx`](./src/frontend/project-page.jsx)):**
   - Queries active service orders across the entire Jira project via JQL (`GET /rest/api/3/search/jql`).
   - Displays live counts for Active Orders, SLA At Risk, Backordered Parts, and Ready for Handover, rendered in native responsive Atlassian Design System components.
3. **Rovo AI Service Advisor (`rovo:agent` + 3 `action` modules → [`src/rovo/actions.js`](./src/rovo/actions.js)):**
   - `get-bay-telemetry`: Reads live Jira issue + Forge KVS telemetry and returns exact SLA assessment + UTC timestamp.
   - `log-bay-update`: Updates workshop stage, bay assignment, or parts status in Forge KVS and posts a synchronized audit trail comment to Jira.
   - `draft-customer-update`: Generates a transparent, factual customer status message grounded strictly in live Jira + Forge KVS state (zero invented ETAs).

---

## Verification & Testing (3 Steps for Judges)
1. **Run Unit Tests (SLA Engine & Customer Brief Grounding):**
   ```bash
   npm install
   npm test
   ```
2. **Validate Forge Manifest:**
   ```bash
   forge lint
   ```
3. **Deploy & Install to Your Jira Cloud Developer Site:**
   ```bash
   forge register
   forge deploy
   forge install --product jira
   ```
   Open any Jira issue to use the **AutoPulse Service Bay & SLA** panel, open **AutoPulse Workshop Hub** in the project sidebar, or invoke **AutoPulse Service Advisor** inside **Rovo**.

---

## Repository Map
- [`manifest.yml`](./manifest.yml) — Atlassian Forge manifest (`jira:issuePanel`, `jira:projectPage`, `rovo:agent`, 3 `action` modules, `nodejs22.x`).
- [`src/sla-engine.js`](./src/sla-engine.js) — Pure SLA risk & grounded customer brief domain engine.
- [`src/resolvers/index.js`](./src/resolvers/index.js) — Forge backend resolvers for Jira REST API v3 & Forge KVS.
- [`src/rovo/actions.js`](./src/rovo/actions.js) — Rovo Agent action handlers (`getBayTelemetry`, `logBayUpdate`, `draftCustomerUpdate`).
- [`src/frontend/issue-panel.jsx`](./src/frontend/issue-panel.jsx) — Native Forge UI Kit 2 Jira Issue Panel.
- [`src/frontend/project-page.jsx`](./src/frontend/project-page.jsx) — Native Forge UI Kit 2 Workshop Command Center.
- [`tests/sla-engine.test.js`](./tests/sla-engine.test.js) — Automated Node 22 unit tests.

---

*Legal Notice: AutoPulse Forge is an independent community hackathon application created for Atlassian Codegeist 2026 and is not endorsed by or affiliated with Atlassian Pty Ltd.*
