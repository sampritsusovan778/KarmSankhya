# SankhyaKarm

## What This Is

SankhyaKarm is an AI-enabled Skill Intelligence and Competency Management Platform for India's Official Statistical System (MoSPI, DIID, and NSSTA officials, trainers, and administrators). It replaces ad-hoc course discovery with structured FRAC-based competency mapping, evidence-backed skill-gap analysis, and personalized learning pathways across iGOT Karmayogi and NSSTA TPAC programmes.

> Note: Repository directory is `d:\KarmSankhya`; product name is **SankhyaKarm**.

## Core Value

A closed-loop operational system where an official's verified competency ledger drives constraint-aware training plans, uploaded training materials produce SME-reviewed, citation-linked MCQ assessments, and completed learning automatically updates workforce readiness analytics.

## Users & Roles

- **Official / Learner** (`OFFICIAL`): Division- and cadre-scoped view of competency matrix, gaps, baseline diagnostics, personalized IDP, study copilot, and assessment history.
- **NSSTA Trainer / SME** (`TRAINER`): Uploads training materials (PDF, DOCX, PPTX, transcripts), reviews/governs AI-generated MCQ banks (`DRAFT` → `APPROVED` → `ACTIVE` → `RETIRED`), monitors cohort weak areas and item telemetry.
- **Division / DIID Admin** (`ADMIN`): Manages FRAC competency frameworks, role benchmarks, HRMS CSV/JSON imports, catalog reconciliation, division/cadre competency heatmaps, TPAC seat-demand forecasting, and pre/post training lift analytics.

## Context & Constraints

- **Framework & Language:** Next.js (App Router), TypeScript (`strict: true`), Tailwind CSS.
- **Database & ORM:** PostgreSQL on Neon with `pgvector` enabled, managed via Prisma ORM.
- **AI / LLM Layer:** Provider-agnostic LLM + embeddings interface supporting free tiers / local models (Google AI Studio free tier, OpenRouter free models, or local Ollama) with strict Zod JSON schema validation — no paid-only API lock-in.
- **Ingestion & Jobs:** Modular TypeScript parsers (PDF, DOCX, PPTX, transcript) backed by a PostgreSQL job queue table for async ingestion and catalog reconciliation.
- **Standards:** English/Hindi (`en` / `hi`) i18n architecture, WCAG 2.1 AA baseline accessibility, immutable audit logging.
- **Deployment & Dev:** Local Windows development, GitHub, Vercel deployment target.
- **Architecture:** Single Next.js repository structured as a strict modular monolith:
  - `src/modules/{identity,competency,catalog-igot,assessment-ai,copilot,analytics}`
  - `src/lib/{llm,parsers,auth,audit}`
  - `prisma/`

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Modular monolith in Next.js App Router | Clear domain boundaries (`identity`, `competency`, `catalog-igot`, `assessment-ai`, `copilot`, `analytics`) without microservice operational overhead | — Pending |
| PostgreSQL (Neon) + `pgvector` + Prisma | Single database for relational data, vector search, and PG-backed job queue; branches easily for preview/dev | — Pending |
| Provider-agnostic LLM & embeddings with Zod validation | Avoids paid-only API lock-in; works with Google AI Studio free tier, OpenRouter free models, or local Ollama | — Pending |
| Append-only Competency Evidence Ledger | Preserves provenance, source weighting, and validity windows for auditable readiness calculations | — Pending |
| Spec-compliant iGOT/Sunbird adapter + local test harness | Live government credentials out of scope for v1; enables realistic integration testing and future drop-in wiring | — Pending |
| Two-stage MCQ generation + SME review gate | Prevents hallucinated or ungrounded questions from reaching learners; ensures Bloom's taxonomy alignment and citation accuracy | — Pending |

## Out of Scope (v1)

- Live production credentials/connections to Jan Parichay SSO or live iGOT Karmayogi government servers.
- Embedded cloud IDEs, Docker virtual lab sandboxes, or raw video transcoding/hosting (ingest video via transcripts/captions).
- Live HRMS/payroll API sync and external SMS/email gateways (use CSV/JSON bulk import and in-app notifications).
- Native mobile apps.

---
*Last updated: 2026-12-19 after project initialization*
