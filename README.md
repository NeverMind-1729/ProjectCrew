# ProjectCrew full-stack starter

A React + Node.js + Supabase starter based on the ProjectCrew workflow. The frontend has an interactive demo mode so you can explore it before connecting a Supabase project. The Node API contains the JWT, Argon2id, profile, match, invite, team vote, project completion, and rating routes.

## Run the demo

1. Install Node.js LTS.
2. Open a terminal in this folder.
3. Run `npm install`.
4. Run `npm run dev` and open the Vite address shown in the terminal.
5. Choose **Try the interactive demo**. The demo stores example profiles and projects in this browser only.

## Connect Supabase and the API

1. Create a Supabase project.
2. In Supabase SQL Editor, run `supabase/schema.sql`.
3. Copy `server/.env.example` to `server/.env`.
4. Fill in `SUPABASE_URL`, the server-only `SUPABASE_SERVICE_ROLE_KEY`, and a long random `JWT_SECRET`.
5. Run `npm install` from the project root, then `npm run dev`.
6. Create an account from the app. The API uses Argon2id to hash passwords and returns a short-lived JWT for Bearer authentication. JWTs are kept in React memory and are not written to local storage.

Keep the Supabase service-role key and JWT secret in `server/.env` only. Never add either to the React client or commit `.env` files. Configure HTTPS, backups, rate limits, email recovery, moderation, and stricter Supabase policies before launching for real users.

## Included behavior

- Unique pseudonymous usernames, account creation, and profile setup.
- Multiple skill roles with role-specific specializations and an optional description.
- A fixed 4.2 displayed rating until three completed projects; then an average across all completed-project feedback, refreshed after each project.
- Reciprocal suggestions: every required role and specialization must match exactly in both directions.
- Open search: available users only; exact role/specialization coverage ranks first, then rating. “Browse all” allows invitations to any available person.
- Project invitations include a short idea. Recipients can accept, pass, or choose a chat-first conversation.
- Active project members are excluded from suggestions and search. Members can leave a project at any time; the remaining group can continue. A project can be completed or dissolved, rated, and continued with the same group as a new project.
- Unlimited team size. Existing members vote on join requests. When all members have voted, the server selects by vote count; ties use newcomer status, fewer projects for newcomers, rating, completed-project count, then a random choice. A candidate must receive majority approval.
- Click a username/avatar to view rating and completed-project count. Profile reports are supported by the API and demo UI.
- Profile picture upload (JPEG, PNG, or WEBP up to 2 MB stored in the private `avatars` Supabase Storage bucket at `avatars/{userId}`) with 3-tier server-enforced visibility (`public` Open to All, `team_only` Only Team Members, `selected_people` Only Selected People via `avatar_allowed_viewers`), signed URLs, and automatic initials fallback whenever `avatar_url` is `null`.

## Main files

- `client/src/App.jsx` — React screens, local demo data, matching display, invites, project lifecycle, ratings, and profile picture / visibility controls.
- `client/src/styles.css` — layout and responsive styles.
- `client/src/api.js` — authenticated API helper (supports JSON and `FormData` uploads).
- `server/src.js` — Express API, auth verification, matching rules, voting, rating updates, and `POST /api/profile/avatar` + visibility enforcement (`getVisibleAvatar`).
- `supabase/schema.sql` — tables (`profiles`, `avatar_allowed_viewers`, projects, invites, votes), constraints, RLS, and rating refresh function.
- `.env.example` — server configuration template.

## Important prototype limits

Demo profiles, ratings, votes, and chats are sample data. The demo chat is stored in browser local storage and is **not end-to-end encrypted**. The API starter does not yet implement end-to-end key management; do not use it for private conversations. Use a reviewed E2E design before enabling real private chat. The SQL/API starter also needs production security review, atomic transactions for simultaneous votes/invites, abuse controls, account recovery, and moderation workflows before public deployment.

