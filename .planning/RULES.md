# SankhyaKarm — Non-Negotiable Engineering Rules

1. **NO SILENT MOCKS OR FALLBACKS**
   - Never catch an error and return hardcoded/fake data.
   - Never hardcode scores, recommendations, or analytics in UI components. Every number must come from PostgreSQL via a typed service query.

2. **STRICT LAYER BOUNDARIES**
   - `app/api/**` and Server Actions may ONLY: authenticate, parse with Zod, call a `service.ts` function, and return a typed response.
   - All Prisma queries live in `src/modules/*/service.ts` (or `repo.ts`). Zero Prisma imports in `app/**` or `components/**`.
   - All pure business logic (gap scoring, prerequisite DAG validation, item difficulty/discrimination math, RBAC/ABAC predicates) lives in `domain.ts` with zero framework/DB imports.

3. **AUTH & ABAC AT THE SERVICE LAYER**
   - Every service method that reads or mutates tenant/user data MUST accept `actor: ActorContext` as its first argument and run an explicit policy check before querying.
   - Every state-changing admin/trainer action (publishing an exam, overriding competency, changing roles, approving nomination) MUST write an entry to `audit_logs` inside the same Prisma `$transaction`.

4. **AI ISOLATION & FAIL-CLOSED BEHAVIOR**
   - LLMs are called ONLY through `src/lib/adapters/llm.ts`.
   - Every structured LLM output MUST be parsed with Zod. Invalid outputs retry once with validation feedback, then mark the job `FAILED`.
   - AI-generated MCQs ALWAYS save as `status: "DRAFT"` with mandatory `sourceChunkId` provenance. They can never appear in live assessments without human `APPROVED` transition.

5. **TYPESCRIPT & TESTING GATES**
   - `strict: true`, `noUncheckedIndexedAccess: true`. No `any`, no `@ts-ignore`, no `as unknown as`.
   - Every new `domain.ts` rule and ABAC boundary requires a Vitest test before the phase is considered complete.

6. **UI DISCIPLINE**
   - Clean, utilitarian enterprise/government UI (accessible tables, clear status badges, keyboard-navigable forms, WCAG 2.1 AA contrast).
   - No decorative glassmorphism, no unrequested animations, no fake "AI thinking" theater when running deterministic SQL queries.
