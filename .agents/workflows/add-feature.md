---
description: Safely design, migrate, implement, test, and document a new feature in ProjectCrew without breaking existing functionality.
---

When the user runs `/add-feature`, follow this autonomous update loop:

1. Read `.agents/agents.md` and `.agents/skills/feature-evolution/SKILL.md`.
2. Summarize a concise 4-bullet **Impact Plan** (Database changes, Backend routes, React UI changes, New tests) and immediately start building.
3. Generate any needed SQL migration file in `server/db/migrations/` and highlight if the user needs to paste it into Supabase.
4. Build the backend and React.js frontend changes while keeping the locked tech stack intact.
5. Run `.agents/skills/qa-security-auditor/SKILL.md` (all 13 baseline tests + new feature tests + secret scan). Fix any failures automatically until 100% pass.
6. Update `.agents/agents.md` to document the new capability, then show the user the `git add / commit / push` summary.
