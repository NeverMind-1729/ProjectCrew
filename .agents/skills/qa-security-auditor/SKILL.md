---
name: qa-security-auditor
description: Executes automated unit/integration tests for all 13 ProjectCrew evaluation scenarios and audits for security/privacy violations.
---

# QA & Security Verification Suite

After any code update, run `npm test` in `/server` and `npm run build` in `/client`. Verify all 13 scenarios from the ProjectCrew Technical Report:
1. Valid role coverage across all members -> Group passes feasibility.
2. Missing even one required role for any member -> Group rejected.
3. Single prohibited-role conflict (even if member offers other needed roles) -> Group rejected.
4. Optional roles present vs. absent -> Changes ranking order only; never overrides prohibition.
5. Inactive (`closed`/`expired`) member -> Excluded from candidate pool.
6. Already-teamed member -> Excluded from candidate pool.
7. One member rejects proposal -> Proposal closes for everyone; zero chat access.
8. Proposal passes `expires_at` -> Proposal marked expired; acceptance blocked.
9. Unanimous acceptance -> Atomic transaction activates team, creates memberships, enables chat.
10. Duplicate rating for same `(team_id, rater_id, ratee_id)` -> Rejected (`409`).
11. User with 1 or 2 ratings -> `publicRating` is `null` (hidden).
12. User receives 3rd eligible rating -> `publicRating` displays average + count.
13. Member departs -> Blocked from reading/sending new messages; mutual rating eligibility unlocked; group key version incremented.

## Security Audit Checklist
- Confirm `SUPABASE_SERVICE_ROLE_KEY` does not appear anywhere in `/client`.
- Confirm `/api/teams/:id/messages` rejects any JSON body containing a `text`, `message`, or `plaintext` field.
- Confirm `.env` is ignored by `git status`.
