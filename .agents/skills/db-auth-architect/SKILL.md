---
name: db-auth-architect
description: Creates the Supabase PostgreSQL schema, RLS policies, Argon2id password hashing, and Node.js JWT session middleware for ProjectCrew.
---

# Database & Authentication Architecture

## 1. PostgreSQL Schema (`server/db/schema.sql`)
Create exact tables matching the ProjectCrew data model:
1. `users`: `id` (UUID PK), `email` (UNIQUE), `password_hash` (TEXT), `display_name`, `bio`, `account_status` (`'active' | 'suspended'`), `created_at`.
2. `roles`: `id` (UUID PK), `stable_name` (UNIQUE), `category`, `active` (BOOLEAN). Seed initial canonical roles (e.g., Programmer, 3D Artist, 2D Artist, Sound Designer, Writer, Human Resources, Middle Management).
3. `user_roles`: `user_id` (FK), `role_id` (FK), `self_level` (INT CHECK `self_level BETWEEN 1 AND 5`), `created_at`, PRIMARY KEY (`user_id`, `role_id`).
4. `team_requests`: `id` (UUID PK), `owner_user_id` (FK), `status` (`'searching' | 'matched' | 'closed' | 'expired'`), `max_members` (INT DEFAULT 4), `created_at`, `expires_at`. Enforce at most one `'searching'` request per user via partial unique index.
5. `request_roles`: `request_id` (FK), `role_id` (FK), `requirement_type` (`'required' | 'optional' | 'prohibited'`), PRIMARY KEY (`request_id`, `role_id`).
6. `recommendations`: `id` (UUID PK), `group_key` (TEXT), `status` (`'pending' | 'accepted' | 'rejected' | 'expired'`), `score_breakdown` (JSONB), `created_at`, `expires_at`.
7. `recommendation_members`: `recommendation_id` (FK), `member_user_id` (FK), `response` (`'pending' | 'accepted' | 'rejected'`), PRIMARY KEY (`recommendation_id`, `member_user_id`).
8. `teams`: `id` (UUID PK), `status` (`'active' | 'closed'`), `created_at`.
9. `memberships`: `id` (UUID PK), `team_id` (FK), `user_id` (FK), `joined_at`, `left_at` (NULL while active).
10. `ratings`: `id` (UUID PK), `team_id` (FK), `rater_id` (FK), `ratee_id` (FK), `score` (INT CHECK `1..5`), `tags` (TEXT[]), `created_at`, UNIQUE (`team_id`, `rater_id`, `ratee_id`).
11. `messages`: `id` (UUID PK), `team_id` (FK), `sender_id` (FK), `ciphertext` (TEXT NOT NULL), `nonce` (TEXT NOT NULL), `key_version` (INT NOT NULL), `created_at`. (Strictly NO plaintext column).
12. `public_keys`: `user_id` (FK), `device_id` (TEXT), `public_key` (TEXT), `key_version` (INT), PRIMARY KEY (`user_id`, `device_id`).

Enable RLS (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`) on every table and write policies restricting reads/writes to authorized owners and active team members.

## 2. Authentication Rules (`server/routes/auth.js` & `server/middleware/auth.js`)
- Hash passwords using `argon2.hash(password, { type: argon2.argon2id })`. Never log or return `password_hash`.
- Sign JWTs with `HS256`, `issuer`, `audience`, and `expiresIn` from `.env`.
- Middleware must verify signature, `iss`, `aud`, `exp`, and reject `none` or asymmetric algorithms.
