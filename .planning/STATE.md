# Project State

## Project Reference

See: `.planning/PROJECT.md` (updated 2026-12-19)

**Core value:** A closed-loop operational system where an official's verified competency ledger drives constraint-aware training plans, uploaded training materials produce SME-reviewed, citation-linked MCQ assessments, and completed learning automatically updates workforce readiness analytics.
**Current focus:** Phase 9 — Active PostgreSQL Job Queue & Real `pgvector` Retrieval

## Current Position

Phase: 9 of 11 (Production Hardening & Gap-Closure Milestone)
Plan: Ready
Status: Phase 8 complete; ready to start Phase 9
Last activity: 2026-12-19 — Phase 8 binary parsing, Trainer MCQ UI, inline SME edit, exam timer, and closed-loop scoring completed

Progress: [██████████] 100%

## Accumulated Context

### Decisions

- Product name: **SankhyaKarm** (repo directory: `d:\KarmSankhya`).
- Architecture: Single Next.js (App Router) strict modular monolith (`src/modules/{identity,competency,catalog-igot,assessment-ai,copilot,analytics}`, `src/lib/{llm,parsers,auth,audit}`, `prisma/`).
- Data layer: PostgreSQL on Neon with `pgvector` + Prisma ORM; PG-backed job queue table.
- AI layer: Provider-agnostic LLM + embeddings (Google AI Studio free tier, OpenRouter free models, or local Ollama) with strict Zod JSON schema validation.
- Standards: English/Hindi i18n architecture, WCAG 2.1 AA baseline accessibility, immutable audit logging.

### Pending Todos

- Confirm Neon database project / `DATABASE_URL` or provision a new Neon project before Phase 1 migration.
- Choose default local/dev LLM provider (`google-ai-studio`, `openrouter`, or `ollama`) for Phase 5/6 wiring.

### Blockers/Concerns

- None.

---
*Last updated: 2026-12-19*
