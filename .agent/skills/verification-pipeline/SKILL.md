---
name: verification-pipeline
description: Runs automated verification tests after every code change to guarantee zero regressions in matching rules, security, and lifecycle states.
---

# Autonomous Verification Pipeline

After every feature addition or code modification, run the test suite (`npm test` in `/server` and `/client`). Do not proceed to the next feature until all checks below pass:

## Mandatory Evaluation Test Suite (`server/tests/evaluation.test.js`)
Using a deterministic synthetic roster, automatically verify all 13 scenarios from the ProjectCrew Evaluation Plan:
1. **Valid Coverage**: Group covers all required roles with zero prohibitions -> `PASS`.
2. **Missing Required Role**: Even one uncovered required role -> `REJECT`.
3. **Single Prohibited Conflict**: One member offers a role prohibited by another -> `REJECT`.
4. **Optional Role Presence/Absence**: Affects ranking order only; never causes rejection or overrides a prohibition.
5. **Inactive Member**: User not in `Searching` state -> excluded from pool.
6. **Already-Teamed Member**: User in an active team -> excluded from pool.
7. **Proposal Rejection**: One member rejects -> proposal closes for all; no chat access created.
8. **Proposal Timeout**: Expired `expires_at` -> proposal closes; cannot be accepted.
9. **Unanimous Acceptance**: All accept -> atomic team creation + chat access granted.
10. **Duplicate Rating**: Second rating for same `(team_id, rater_id, ratee_id)` -> `409 Conflict`.
11. **Fewer Than 3 Ratings**: User has 1 or 2 ratings -> public rating returns `null` / hidden.
12. **Exactly 3 Ratings**: User receives 3rd eligible rating -> public aggregate + count displayed.
13. **Member Departure**: Leaving user loses future message read/write access; triggers mutual rating eligibility window; triggers group chat key rotation.

## Security Audit Check
Before concluding any task, scan the codebase to confirm:
- Zero hardcoded secrets or API keys exist in tracked files.
- `messages` endpoints reject any payload containing unencrypted plaintext fields.
