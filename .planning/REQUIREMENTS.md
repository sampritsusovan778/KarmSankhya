# Requirements: SankhyaKarm

**Defined:** 2026-12-19
**Core Value:** A closed-loop operational system connecting verified competency ledgers, constraint-aware learning plans, citation-linked SME-reviewed assessments, and workforce readiness analytics.

## v1 Requirements

### Identity, RBAC/ABAC & Audit Trail (`IDN`)

- [ ] **IDN-01**: User can authenticate via local credentials through an OIDC/SAML-ready auth boundary (pluggable provider interface).
- [ ] **IDN-02**: Access control enforces both role (`OFFICIAL`, `TRAINER`, `ADMIN`) and attributes (division, cadre) on API routes, server actions, and UI views.
- [ ] **IDN-03**: System writes immutable audit log entries for assessments, manual overrides, imports, role/scope changes, and governance transitions.

### FRAC Competency Ontology & Evidence Ledger (`CMP`)

- [ ] **CMP-01**: System models the 4-domain MoSPI FRAC competency framework (Statistical, Technical, Digital Governance, Behavioural/Managerial) with L1–L5 proficiency rubrics.
- [ ] **CMP-02**: Admin can configure role/designation benchmarks mapping required competencies and target proficiency levels (plus divisional mandates and progression paths).
- [ ] **CMP-03**: Admin can bulk import HRMS profiles via CSV/JSON with validation, dry-run preview, and error reporting.
- [ ] **CMP-04**: System maintains an append-only Competency Evidence Ledger with source weighting (HRMS baseline, diagnostic, course completion, supervisor endorsement) and configurable skill validity windows.
- [ ] **CMP-05**: System derives effective competency level and confidence score deterministically from active, weighted ledger entries (never mutating historical evidence).

### Gap Engine & Baseline Diagnostics (`GAP`)

- [ ] **GAP-01**: Deterministic gap engine computes skill gaps across current role benchmark, career progression target, and divisional mandates with explicit provenance/breakdown.
- [ ] **GAP-02**: System identifies low-confidence or expired-validity skills and recommends targeted baseline diagnostics.
- [ ] **GAP-03**: Official can take short, blueprint-locked diagnostic quizzes; completion appends diagnostic evidence to the ledger and recalculates gaps.

### Unified Catalog, iGOT Adapter & IDP Engine (`CAT`)

- [ ] **CAT-01**: System maintains a normalized catalog registry covering both iGOT Karmayogi self-paced modules and NSSTA TPAC scheduled batches with taxonomy crosswalk to FRAC competencies.
- [ ] **CAT-02**: Sunbird/iGOT-contract adapter provides idempotent sync and webhook ingestion endpoints plus a local test harness.
- [ ] **CAT-03**: PostgreSQL job queue supports scheduled/manual catalog reconciliation runs with retry state and run logs.
- [ ] **CAT-04**: Constraint-aware IDP generator produces prerequisite-ordered, weekly-hour-budgeted learning plans with traceable gap justifications for every recommended item.
- [ ] **CAT-05**: Completing a mapped course/batch or passing its assessment appends completion evidence to the ledger and refreshes the official's gaps and IDP status.

### Document Ingestion & Governed MCQ Assessment Engine (`ASM`)

- [ ] **ASM-01**: Trainer can upload PDF, DOCX, PPTX, and video transcript files; async PG job queue parses, chunks, tags provenance (file, page/slide/timestamp), and embeds chunks into `pgvector`.
- [ ] **ASM-02**: Provider-agnostic LLM & embeddings layer supports Google AI Studio free tier, OpenRouter free models, or local Ollama with strict Zod JSON schema validation and retries.
- [ ] **ASM-03**: Two-stage MCQ pipeline (generator + verification pass) produces Bloom's-tagged, distractor-explained, source-cited MCQs stored as `DRAFT`.
- [ ] **ASM-04**: Trainer SME review workflow enforces state transitions `DRAFT` → `APPROVED` → `ACTIVE` → `RETIRED` with inline edit, citation preview, and audit logging.
- [ ] **ASM-05**: Learner exam runner delivers blueprint-based quizzes with timer/navigation, submits answers, records immutable attempt history, and displays distractor-level explanations with citations.
- [ ] **ASM-06**: Post-attempt telemetry computes per-item difficulty index (p-value) and discrimination index (point-biserial / upper-lower) for Trainer review.

### Scoped RAG Study Copilot & Role Dashboards (`COP` / `DSH`)

- [ ] **COP-01**: Scoped RAG Study Copilot answers learner questions strictly from `APPROVED` ingested materials, enforcing inline provenance citations and refusing unsupported claims.
- [ ] **DSH-01**: Learner dashboard displays competency matrix, prioritized skill gaps, active IDP, and assessment history.
- [ ] **DSH-02**: Trainer dashboard displays material ingestion job status, question bank governance queue, item telemetry, and cohort weak areas.
- [ ] **DSH-03**: Admin dashboard displays division/cadre competency heatmap, TPAC seat-demand forecasting, and pre/post training lift metrics.
- [ ] **PLT-01**: Application supports English/Hindi (`en` / `hi`) i18n message architecture and meets WCAG 2.1 AA baseline accessibility (semantic landmarks, keyboard nav, contrast, ARIA).

## v2 / Out of Scope for v1

- **OOS-01**: Live production credentials/connections to Jan Parichay SSO or live iGOT Karmayogi government servers.
- **OOS-02**: Embedded cloud IDEs, Docker virtual lab sandboxes, or raw video transcoding/hosting.
- **OOS-03**: Live HRMS/payroll API sync and external SMS/email gateways.
- **OOS-04**: Native mobile apps.

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| IDN-01, IDN-02, IDN-03 | Phase 1 | Pending |
| PLT-01 (foundation) | Phase 1 | Pending |
| CMP-01, CMP-02, CMP-03, CMP-04, CMP-05 | Phase 2 | Pending |
| GAP-01, GAP-02, GAP-03 | Phase 3 | Pending |
| CAT-01, CAT-02, CAT-03, CAT-04, CAT-05 | Phase 4 | Pending |
| ASM-01, ASM-02, ASM-03, ASM-04, ASM-05, ASM-06 | Phase 5 | Pending |
| COP-01, DSH-01, DSH-02, DSH-03, PLT-01 (polish) | Phase 6 | Pending |

**Coverage:**
- v1 requirements: 24 mapped
- Unmapped: 0 ✓

---
*Last updated: 2026-12-19 after project initialization*
