# AGENTS.md — ProjectCrew Autonomous Engineering Rules

## 1. Project Overview
ProjectCrew is a collaborative platform for finding compatible project teams using structured role constraints (Required, Optional, Prohibited), explainable ranking, unanimous team acceptance, end-to-end encrypted (E2E) team chat, and history-verified reputation ratings.

## 2. Tech Stack & Architecture
- **Frontend (`/client`)**: React.js (Vite) + Tailwind CSS + Web Cryptography API (for client-side E2E chat encryption).
- **Backend (`/server`)**: Node.js + Express REST API containing all authoritative matching, state-transition, and rating logic.
- **Database**: Supabase (PostgreSQL) with strict Row Level Security (RLS) enabled on all tables.
- **Authentication**: Custom Node.js JWT sessions (algorithm pinned to `HS256`, short-lived tokens) + `argon2` (Argon2id variant with unique random salt) for password hashing. Do NOT run competing auth systems.

## 3. Strict Security Rules (Zero Tolerance)
1. **Secret Management**: Never hardcode API keys, JWT secrets, or database URLs. Always load them via `process.env`. Never modify `.gitignore` to allow `.env`.
2. **Frontend Isolation**: `SUPABASE_SERVICE_ROLE_KEY` must ONLY exist in `/server`. Never import or expose it in `/client`.
3. **E2E Chat Privacy**: Messages are encrypted on the client using AES-GCM with a unique nonce before hitting the API. The database `messages` table must ONLY store `ciphertext`, `nonce`, `key_version`, and routing metadata—never plaintext. Rotate the team symmetric key whenever a member leaves.
4. **Input Validation**: Validate all incoming API payloads on the server using `zod` or `joi`.

## 4. Core Domain Rules (From Technical Report)
- **Canonical Roles**: Never match using free-text strings; always use canonical `role_id`s from the `roles` table.
- **Hard Constraints vs. Ranking**:
  - A candidate group is feasible ONLY if: (a) group size is within `max_members`, (b) all members are in `Searching` status, (c) every member's `required` roles are covered by at least one *other* member, and (d) NO member offers a role in ANY other member's `prohibited` set.
  - Optional roles affect ranking score ONLY and can NEVER override a prohibited role conflict.
- **Unanimous Acceptance**: A recommendation is a proposal snapshot. A team becomes active ONLY when all proposed members accept via an atomic database transaction that re-verifies everyone's availability.
- **Ratings & Newcomer Fairness**:
  - Public ratings remain hidden until a user has `>= 3` eligible ratings.
  - Internally rank newcomers using the Bayesian shrinkage formula: `adjusted = (k * prior + n * observed_average) / (k + n)`.
  - Enforce one rating per `(team_id, rater_id, ratee_id)` based strictly on `memberships` overlap timestamps.

## 5. Autonomous Pipeline Workflow
Whenever implementing any feature, follow this exact loop:
1. Read the relevant skill in `.agent/skills/` before writing code.
2. Write modular, clean code with clear error handling.
3. Run automated tests (`npm test`) and linting after every module update.
4. If a test fails, inspect the error, fix the root cause, and re-run until 100% green before moving to the next task.
