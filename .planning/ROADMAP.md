# Roadmap: SankhyaKarm

**Overview:** 6 phases deliver SankhyaKarm as a modular-monolith Next.js application backed by Neon PostgreSQL (`pgvector`), Prisma ORM, and a provider-agnostic LLM layer — building from secure multi-scoped foundation through competency ledgers, diagnostics, catalog/IDP, governed AI assessments, and copilot/analytics dashboards.

## Phases

- [x] **Phase 1: Foundation, Identity, RBAC/ABAC & Audit Core** — Scaffold Next.js modular monolith, Neon/Prisma/`pgvector`, `en`/`hi` i18n, WCAG baseline shell, pluggable auth boundary, division/cadre RBAC/ABAC, and immutable audit log.
- [x] **Phase 2: FRAC Competency Ontology & Evidence Ledger** — 4-domain MoSPI framework (L1–L5 rubrics), role benchmarks, HRMS CSV/JSON bulk import, append-only weighted evidence ledger, and deterministic effective-level calculation.
- [x] **Phase 3: Gap Engine & Baseline Diagnostics** — Multi-lens deterministic gap analysis (role, progression, mandate), low-confidence detection, and blueprint-locked diagnostic quizzes that feed back into the evidence ledger.
- [x] **Phase 4: Unified Catalog, iGOT Adapter & IDP Engine** — Normalized iGOT/TPAC catalog with FRAC crosswalk, Sunbird/iGOT-contract adapter & local test harness, PG job queue reconciliation, and constraint-aware IDP generator.
- [x] **Phase 5: Document Ingestion & Governed MCQ Assessment Engine** — Async PDF/DOCX/PPTX/transcript parser & `pgvector` embedder, provider-agnostic LLM layer with Zod validation, two-stage MCQ generator + verifier, SME review workflow, exam runner, and item telemetry.
- [x] **Phase 6: Scoped RAG Study Copilot & Role Dashboards** — Citation-enforced RAG Study Copilot bound to approved materials, plus Learner, Trainer, and Admin dashboards with heatmap, TPAC seat-demand forecasting, pre/post lift, and final a11y/i18n pass.
- [x] **Phase 7: Public Landing Page, Role-Aware Dashboard & Security Patch** — Split public `/` from authenticated `/dashboard`, gate demo accounts to non-production, lock down evidence & course-completion endpoints against self-attestation, remove dead LLM mock config, and add iGOT webhook simulator CLI.
- [x] **Phase 8: Real Binary Parsing & Trainer Material-to-MCQ UI** — Pure-Node `.pdf`/`.docx`/`.pptx`/transcript binary parser, `multipart/form-data` upload, Trainer upload/approve/generate panel on `/assessments`, inline SME editing, exam countdown & nav, and closed-loop exam-to-evidence scoring.
- [x] **Phase 9: Active PostgreSQL Job Queue & Real `pgvector` Retrieval** — Transactional `JobQueue` worker with retry/backoff/`DEAD_LETTER`, `POST /api/jobs/process` (Admin/`CRON_SECRET`), `EMBED_CHUNKS` writing 768-dim vectors, and pgvector cosine similarity retrieval with explicit lexical fallback mode.
- [x] **Phase 10: Admin Integration Console, Complete Trainer Analytics & Full EN/HI i18n** — Admin `/catalog/sync` console, Trainer `recentJobs` / cohort weak areas / telemetry health summary, and full EN/HI i18n message coverage with clean `AppShell`.
- [x] **Phase 11: End-to-End Verification & `.planning/` Sync** — Expanded Vitest coverage for security/parsing/jobs/exam-scoring/pgvector, full verification gate report (`typecheck`, `lint`, `test`, `build`), and `.planning/` sync.
- [x] **Phase 15: Client-Side AI-Proctored MCQ Assessment Engine (VidyaSathi Architecture)** — Upgrade existing Phase 14 proctoring with `@mediapipe/tasks-vision` BlazeFace short-range `FaceDetector`, canvas bounding-box PiP overlay, multi-frame debounce (`3` consecutive bad checks + cooldown), persisted `startedAt` / `durationMinutes` / `questionOrder`, dedicated `start` / `violation` / `submit` / `attempts` endpoints with server-side timer validation, `useFaceProctor` + `useExamLockdown` hooks, and Reviewer/Admin Integrity Dashboard with clickable Violation Log drawer.

## Phase Details

### Phase 1: Foundation, Identity, RBAC/ABAC & Audit Core
**Goal**: Establish the modular-monolith codebase, database connectivity (Neon + `pgvector`), auth/RBAC/ABAC boundary, audit trail, i18n scaffold, and accessible app shell.
**Requirements**: `IDN-01`, `IDN-02`, `IDN-03`, `PLT-01` (foundation)
**Success Criteria**:
1. Clean modular layout exists (`src/modules/{identity,competency,catalog-igot,assessment-ai,copilot,analytics}`, `src/lib/{llm,parsers,auth,audit}`, `prisma/`).
2. Local credential sign-in works behind an OIDC/SAML-ready auth interface with seeded `OFFICIAL`, `TRAINER`, and `ADMIN` accounts across divisions/cadres.
3. RBAC/ABAC guards block cross-division and unauthorized role access on API routes and pages, and all sensitive actions append immutable audit rows.
4. `en`/`hi` message switching and accessible navigation shell render cleanly on desktop and mobile viewports.

### Phase 2: FRAC Competency Ontology & Evidence Ledger
**Goal**: Implement the 4-domain FRAC ontology, role benchmarks, HRMS CSV/JSON importer, and append-only weighted evidence ledger.
**Requirements**: `CMP-01`, `CMP-02`, `CMP-03`, `CMP-04`, `CMP-05`
**Success Criteria**:
1. Seeded MoSPI FRAC framework covers all 4 domains with L1–L5 rubrics and realistic role benchmarks.
2. Admin can upload HRMS CSV/JSON profiles, preview validation results, and commit records idempotently.
3. Effective competency level and confidence score are deterministically computed from weighted, non-expired evidence rows.

### Phase 3: Gap Engine & Baseline Diagnostics
**Goal**: Build deterministic gap calculation across current role, progression, and mandate lenses, paired with short blueprint-locked diagnostic quizzes.
**Requirements**: `GAP-01`, `GAP-02`, `GAP-03`
**Success Criteria**:
1. Official sees itemized gaps with source lens (role/progression/mandate), target vs. effective level, and confidence.
2. Low-confidence or expired skills trigger targeted diagnostic quiz recommendations.
3. Submitting a diagnostic quiz appends weighted diagnostic evidence to the ledger and immediately refreshes gap scores.

### Phase 4: Unified Catalog, iGOT Adapter & IDP Engine
**Goal**: Create the unified iGOT/TPAC catalog, spec-compliant Sunbird/iGOT sync & webhook harness, PG reconciliation queue, and weekly-hour-budgeted IDP generator.
**Requirements**: `CAT-01`, `CAT-02`, `CAT-03`, `CAT-04`, `CAT-05`
**Success Criteria**:
1. Catalog stores iGOT self-paced modules and NSSTA TPAC scheduled batches mapped to FRAC competencies via crosswalk.
2. Idempotent sync/webhook endpoints and local test harness run through the PG job queue with auditable run history.
3. IDP generator respects prerequisites and weekly hour budgets, explaining which gap each item addresses.
4. Completing a mapped course/batch writes completion evidence back into the ledger, closing the loop.

### Phase 5: Document Ingestion & Governed MCQ Assessment Engine
**Goal**: Deliver async document ingestion into `pgvector`, provider-agnostic LLM + Zod pipeline, two-stage cited MCQ generation, SME review workflow, exam runner, and item telemetry.
**Requirements**: `ASM-01`, `ASM-02`, `ASM-03`, `ASM-04`, `ASM-05`, `ASM-06`
**Success Criteria**:
1. Uploading PDF, DOCX, PPTX, or transcript files enqueues an async job that extracts text, tags provenance, and writes embeddings to `pgvector`.
2. LLM adapter works via Google AI Studio free tier, OpenRouter free models, or Ollama with strict Zod JSON validation (plus deterministic mock fallback for tests).
3. Two-stage MCQ generation produces Bloom's-tagged, citation-linked `DRAFT` items; Trainers transition items through `DRAFT` → `APPROVED` → `ACTIVE` → `RETIRED`.
4. Learners take exams with distractor-level cited explanations; item telemetry computes difficulty and discrimination indices.

### Phase 6: Scoped RAG Study Copilot & Role Dashboards
**Goal**: Ship the citation-enforced RAG Study Copilot and full Learner, Trainer, and Admin operational dashboards with analytics, i18n, and WCAG 2.1 AA verification.
**Requirements**: `COP-01`, `DSH-01`, `DSH-02`, `DSH-03`, `PLT-01` (polish)
**Success Criteria**:
1. Copilot retrieves only from `APPROVED` ingested chunks, attaches inline citations, and declines queries unsupported by retrieved context.
2. Learner, Trainer, and Admin dashboards surface all required metrics including division/cadre competency heatmap, TPAC seat-demand forecasting, and pre/post training lift.
3. Automated tests, build, typecheck, and `en`/Hindi + keyboard/a11y checks pass.

## Progress

| Phase | Plans Complete | Status |
|-------|----------------|--------|
| 1. Foundation, Identity, RBAC/ABAC & Audit Core | 1/1 | Complete |
| 2. FRAC Competency Ontology & Evidence Ledger | 1/1 | Complete |
| 3. Gap Engine & Baseline Diagnostics | 1/1 | Complete |
| 4. Unified Catalog, iGOT Adapter & IDP Engine | 1/1 | Complete |
| 5. Document Ingestion & Governed MCQ Assessment Engine | 1/1 | Complete |
| 6. Scoped RAG Study Copilot & Role Dashboards | 1/1 | Complete |
| 7. Public Landing Page, Role-Aware Dashboard & Security Patch | 1/1 | Complete |
| 8. Real Binary Parsing & Trainer Material-to-MCQ UI | 1/1 | Complete |
| 9. Active PostgreSQL Job Queue & Real `pgvector` Retrieval | 1/1 | Complete |
| 10. Admin Integration Console, Complete Trainer Analytics & Full EN/HI i18n | 1/1 | Complete |
| 11. End-to-End Verification & `.planning/` Sync | 1/1 | Complete |
| 15. Client-Side AI-Proctored MCQ Assessment Engine (VidyaSathi Architecture) | 1/1 | Complete (local commit) |

---
*Last updated: 2026-12-19*
