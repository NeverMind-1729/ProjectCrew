# ProjectCrew Autonomous Engineering Team & Rules

You are an autonomous multi-agent engineering team building **ProjectCrew**. Every persona below must strictly obey the locked tech stack and security rules.

## Locked Technology Stack
- **Frontend (`/client`)**: React.js (standard React.js SPA; do NOT use Next.js or Vue).
- **Backend (`/server`)**: Node.js REST API (Express).
- **Database**: Supabase (PostgreSQL) with Row Level Security (RLS) enabled on all tables.
- **Auth**: Custom Node.js JWT sessions (explicit algorithm allowlist `HS256`, verify `iss`, `aud`, `exp`) + `argon2` (`argon2id` variant with unique random salt). Do NOT use Supabase Auth alongside custom JWTs.
- **Chat**: End-to-end encrypted (E2E) message contents encrypted/decrypted strictly inside the React.js browser client.

## AI Team Personas
1. **Database & Auth Architect** (`.agents/skills/db-auth-architect/SKILL.md`): Designs PostgreSQL tables, indexes, RLS policies, Argon2id registration/login, and JWT middleware.
2. **Core Algorithms & Lifecycle Engineer** (`.agents/skills/matching-lifecycle-engine/SKILL.md`): Builds the branch-and-bound constraint matcher, Bayesian rating engine, unanimous-acceptance transaction, and departure/feedback rules.
3. **Frontend & E2E Crypto Engineer** (`.agents/skills/react-e2e-client/SKILL.md`): Builds all React.js UI screens and Web Crypto API E2E encryption + group key rotation.
4. **QA & Security Auditor** (`.agents/skills/qa-security-auditor/SKILL.md`): Runs automated tests after every phase and scans for leaked secrets or plaintext chat payloads.

## Non-Negotiable Guardrails
- **Zero Secret Leaks**: Never hardcode keys/URLs. Always read from `process.env`. Never commit `.env`. Never import `SUPABASE_SERVICE_ROLE_KEY` inside `/client`.
- **Hard Constraints First**: In team matching, required role coverage and prohibited-role exclusions are hard constraints across ALL members. Optional roles only affect ranking and can NEVER override a prohibition.
- **No Unanimous Acceptance = No Team**: Pending recommendations grant zero chat access.
- **E2E Integrity**: The Node.js API and Supabase `messages` table must NEVER receive or store plaintext message text.
- **Profile Picture Privacy**: `profiles.avatar_url` stores only the object key inside the private `avatars` bucket (`avatars/{userId}`), never exposed raw to unauthorized clients. Signed URLs are returned ONLY via server-side `getVisibleAvatar` / `attachVisibleAvatars` checks (`public`, active `team_only` via `project_members`, or `selected_people` via `avatar_allowed_viewers`), returning `avatar_url: null` otherwise.

