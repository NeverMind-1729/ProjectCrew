---
name: matching-engine
description: Implements the ProjectCrew PostgreSQL schema, constraint-satisfaction matching engine, explainable scoring, and atomic unanimous-acceptance lifecycle.
---

# ProjectCrew Matching & Lifecycle Skill

## 1. Database Schema Requirements (`server/db/schema.sql`)
Generate PostgreSQL tables with foreign keys, indexes, and RLS policies for:
- `users` (`id`, `email`, `password_hash`, `display_name`, `bio`, `account_status`, `created_at`)
- `roles` (`id`, `stable_name`, `category`, `active`)
- `user_roles` (`user_id`, `role_id`, `self_level` CHECK 1..5, `created_at`)
- `team_requests` (`id`, `owner_user_id`, `status`, `max_members`, `created_at`, `expires_at`)
- `request_roles` (`request_id`, `role_id`, `requirement_type` ENUM `'required' | 'optional' | 'prohibited'`)
- `recommendations` (`id`, `group_key`, `status`, `score_breakdown` JSONB, `created_at`, `expires_at`)
- `recommendation_members` (`recommendation_id`, `member_user_id`, `response` ENUM `'pending' | 'accepted' | 'rejected'`)
- `teams` (`id`, `status`, `created_at`)
- `memberships` (`team_id`, `user_id`, `joined_at`, `left_at`)
- `ratings` (`id`, `team_id`, `rater_id`, `ratee_id`, `score`, `tags`, `created_at`, UNIQUE(`team_id`, `rater_id`, `ratee_id`))
- `messages` (`id`, `team_id`, `sender_id`, `ciphertext`, `nonce`, `key_version`, `created_at`)
- `public_keys` (`user_id`, `device_id`, `public_key`, `key_version`)

## 2. Matching Algorithm Implementation (`server/services/matcher.js`)
1. **Candidate Pool**: Query users with active `Searching` requests using indexed `role_id` lookups.
2. **Backtracking / Branch-and-Bound**:
   - Start with the rarest uncovered `required` role.
   - Add eligible candidates who offer that role.
   - **Early Pruning**: Immediately discard any partial group where a newly added member offers a role prohibited by an existing member, or prohibits a role offered by an existing member.
3. **Explainable Ranking (`score(group)`)**:
   - Compute weighted sum of: `required_coverage`, `optional_coverage`, `conservative_reputation` (`(k * prior + n * avg) / (k + n)`), and `newcomer_mix_bonus`.
   - Return both numeric score and human-readable explanation object (e.g., `requiredCovered: "3/3"`, `prohibitedChecksPassed: true`, `newcomerIncluded: true`).

## 3. Atomic Team Activation (`server/services/teamLifecycle.js`)
- When a user submits `accepted`, check if all `recommendation_members` for that `recommendation_id` have `accepted`.
- Execute a serialized transaction: verify all members are still available, create the `teams` row, insert `memberships` rows, and mark their `team_requests` as `matched`.
