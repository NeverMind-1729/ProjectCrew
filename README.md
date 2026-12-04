# ProjectCrew — Setup & Autonomous Build Guide (Temporary README)

Hello!
This repository currently holds the **AI Blueprint & Autonomous Developer Pipeline** for **ProjectCrew** (our team-matching web app). 

Instead of coding everything manually from scratch or having the AI to work for us, these 10 files act as an instruction manual and automated workflow for **Antigravity IDE**. When we open this repo in Antigravity on your laptop, the AI will read these files and build the entire app—following our exact architecture, database schema, matching rules, and security checks.

---

## 1. What Each File in This Repo Does

### Security & Environment Setup
* **`.gitignore`** — Our safety shield. It tells Git to **never** upload `.env`, API keys, passwords, or `node_modules` to GitHub. This prevents accidental key leaks or unauthorized usage.
* **`.env.example`** — A safe placeholder template showing the exact names of the secret keys we need (Supabase URL, Supabase keys, and JWT secret). There are **no real secrets** inside this file.

### The AI Team & Rules (`.agents/`)
* **`.agents/agents.md`** — The master rulebook for Antigravity. It locks in our exact tech stack (**React.js**, **Node.js**, **Supabase PostgreSQL**, **Argon2id + JWT auth**, and **End-to-End Encrypted chat**) and assigns 4 specialized AI roles (Database Architect, Matching Engineer, Frontend/Crypto Engineer, and QA Auditor) so the AI never breaks our core rules.

### Automated Slash Commands (`.agents/workflows/`)
* **`.agents/workflows/build-projectcrew.md`** — Gives us the **`/build-projectcrew`** command inside Antigravity. Running it triggers a 4-stage build pipeline that creates the backend, database SQL, frontend, and automated tests in order.
* **`.agents/workflows/add-feature.md`** — Gives us the **`/add-feature`** command for later. Whenever we want to add a new feature or update the app, this command safely adds it without breaking existing features.

### Specialized AI Skills (`.agents/skills/`)
* **`.agents/skills/db-auth-architect/SKILL.md`** — Teaches the AI how to generate our 12 PostgreSQL tables, Supabase Row Level Security (RLS) policies, Argon2id password hashing, and secure JWT login middleware.
* **`.agents/skills/matching-lifecycle-engine/SKILL.md`** — Teaches the AI our core ProjectCrew logic: matching users based on **Required**, **Optional**, and **Prohibited** roles (where prohibited roles always block a match), explainable team rankings, unanimous acceptance before chat unlocks, and the 3-rating minimum rule.
* **`.agents/skills/react-e2e-client/SKILL.md`** — Teaches the AI how to build all React.js pages and implement browser-side **Web Crypto API (AES-GCM)** encryption so messages are encrypted on the user's device before reaching the server.
* **`.agents/skills/qa-security-auditor/SKILL.md`** — An automatic tester that runs all **13 evaluation scenarios** from our report after every code update and scans the code to ensure no secret keys or unencrypted messages leak.
* **`.agents/skills/feature-evolution/SKILL.md`** — Teaches the AI how to create safe database migrations (`ALTER TABLE`) and update documentation whenever we evolve the app later.

---

