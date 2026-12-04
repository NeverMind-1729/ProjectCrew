---
name: matching-lifecycle-engine
description: Implements ProjectCrew's constraint-satisfaction matching algorithm, explainable ranking, unanimous acceptance transaction, departure, and Bayesian rating system.
---

# Matching Algorithm, Team Lifecycle & Rating Logic

## 1. Two-Stage Constraint Matcher (`server/services/matcher.js`)
- **Stage A — Hard Feasibility Filter**:
  - Pool only users with an active `'searching'` `team_request` and no active team (`memberships.left_at IS NULL`).
  - Use backtracking/branch-and-bound starting from the rarest uncovered `required` role.
  - Prune immediately if `group.length > min(max_members across members)`.
  - For EVERY user `u` in candidate group `G`, let `teammates = G \ {u}` and `offered = union of O(p) for p in teammates`:
    1. If `offered ∩ Proh(u) != ∅` -> **REJECT** immediately.
    2. If `Req(u) ⊈ offered` -> **REJECT** immediately.
- **Stage B — Explainable Ranking (`score(G)`)**:
  - Compute weighted score: `w1 * required_coverage + w2 * bounded_optional_coverage + w3 * conservative_reputation + w4 * newcomer_mix_bonus`.
  - Store structured `score_breakdown` JSON (e.g., `{ requiredCovered: "3/3", optionalCovered: "1/2", prohibitedConflicts: 0, newcomerIncluded: true }`).

## 2. Recommendation & Unanimous Acceptance (`server/services/lifecycle.js`)
- Store recommendation snapshots in `recommendations` and `recommendation_members`.
- Any `'rejected'` response or `NOW() > expires_at` immediately marks the entire recommendation `'rejected'`/`'expired'`.
- When all members have `'accepted'`, run an atomic SQL transaction (or RPC function):
  1. Re-verify every member still has a `'searching'` request and no active team.
  2. Insert `teams` row (`'active'`) and `memberships` rows (`joined_at = NOW()`).
  3. Update all members' `team_requests.status = 'matched'` and `recommendations.status = 'accepted'`.

## 3. Departure & Reputation Fairness (`server/services/ratings.js`)
- **Leaving**: Sets `memberships.left_at = NOW()`. Immediately revokes access to future messages and increments `key_version` so remaining members rotate the E2E group key.
- **Rating Eligibility**: Rater and ratee must share overlapping `[joined_at, COALESCE(left_at, NOW())]` intervals on the same `team_id`, and at least one party must have left or team closed.
- **Display Rule**: Return `publicRating: null` when `count < 3`. When `count >= 3`, return `{ average, count }`.
- **Internal Ranking Score**: Always use Bayesian shrinkage `adjusted = (k * prior + n * observed_average) / (k + n)` (e.g., `k = 3, prior = 3.5`).
