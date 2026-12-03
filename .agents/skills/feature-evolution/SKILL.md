---
name: feature-evolution
description: Governs iterative feature additions, database migrations, and living documentation updates without breaking existing ProjectCrew invariants.
---

# Iterative Feature Evolution Protocol

Whenever the user requests a new feature or modification to ProjectCrew, execute these 5 steps in strict order:

1. **Invariant & Conflict Check**:
   - Verify the new feature does NOT violate core ProjectCrew rules in `.agents/agents.md`:
     - Hard constraints (required roles + prohibited roles across all members) must never be bypassed by optional features.
     - Unanimous acceptance is still required before team activation.
     - E2E chat must never store plaintext on the server.
     - No secrets or API keys may be hardcoded or exposed to `/client`.
   - If the requested feature conflicts with a core rule, warn the user and propose a compliant design before coding.

2. **Non-Destructive Database Migration (`server/db/migrations/`)**:
   - Never drop or overwrite existing tables in `schema.sql` if live data exists.
   - Create a numbered migration file (e.g., `server/db/migrations/002_<feature_name>.sql`) using `ALTER TABLE` / `CREATE TABLE IF NOT EXISTS` and matching Supabase RLS policies.
   - Print the exact migration SQL clearly in chat so the user can run it in the Supabase SQL Editor.

3. **Full-Stack Implementation**:
   - Implement backend validation + API routes in `/server`.
   - Implement matching React.js UI components in `/client`.
   - If the feature requires a new environment variable, add a placeholder to `.env.example` (never `.env`) and notify the user what key to add locally.

4. **Regression + New Feature Tests**:
   - Add new test cases for the feature inside `server/tests/`.
   - Run the entire test suite (`npm test` in `/server` and `npm run build` in `/client`)—including all 13 original evaluation scenarios—to guarantee zero regressions.

5. **Living Blueprint Sync**:
   - Update `.agents/agents.md` and `README.md` with the new feature, API endpoints, and schema changes so future AI sessions stay 100% up to date.
