---
description: Autonomous end-to-end build pipeline for ProjectCrew (DB/Auth -> Matching Engine -> React E2E Client -> QA Audit)
---

When the user runs `/build-projectcrew`, execute the following 4-stage pipeline autonomously without stopping unless a critical manual key is missing:

1. **Stage 1 — Database & Auth Foundation**:
   - Read `.agents/skills/db-auth-architect/SKILL.md`.
   - Scaffold `/server` (`package.json`, Express setup, `.env` loader) and generate `server/db/schema.sql` with all 11 relational tables, constraints, and Supabase RLS policies.
   - Implement `/api/auth/register` and `/api/auth/login` using Argon2id and pinned HS256 JWTs.
   - Verify server boots cleanly and auth unit tests pass.

2. **Stage 2 — Matching Engine, Lifecycle & Ratings**:
   - Read `.agents/skills/matching-lifecycle-engine/SKILL.md`.
   - Implement canonical role seeding, profile/request APIs, branch-and-bound constraint matching, explainable ranking, atomic unanimous-acceptance transactions, member departure, and 3-rating threshold logic.
   - Run evaluation tests for matching and lifecycle rules before moving to Stage 3.

3. **Stage 3 — React.js Client & E2E Encrypted Chat**:
   - Read `.agents/skills/react-e2e-client/SKILL.md`.
   - Scaffold `/client` in React.js with all required views: Auth, Profile & Skill Editor, Team Request Builder (Required/Optional/Prohibited), Recommendation Cards with Score Breakdown, Accept/Reject Controls, E2E Encrypted Team Chat, and Leave/Feedback Forms.
   - Verify `/client` compiles with zero errors.

4. **Stage 4 — Full QA & Security Audit**:
   - Read `.agents/skills/qa-security-auditor/SKILL.md`.
   - Execute all 13 evaluation scenarios and run the secret-leak security scan. Fix any failing test automatically and loop until 100% pass.
