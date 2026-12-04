---
name: react-e2e-client
description: Builds the React.js frontend screens and browser-side Web Crypto API end-to-end encryption for ProjectCrew team chat.
---

# React.js Client & Client-Side E2E Encryption

## 1. Required React.js Views (`client/src/pages/`)
1. **AuthPage**: Registration and Sign-in forms storing the short-lived JWT securely in memory/session storage.
2. **ProfileRolesPage**: Select canonical roles from `/api/roles` and set `self_level` (1–5), clearly labeled as "Self-Assessed Skill Level".
3. **RequestBuilderPage**: Create/cancel a search request by classifying canonical roles into three distinct buckets: **Required**, **Optional**, and **Prohibited**, plus `max_members`.
4. **RecommendationsPage**: View candidate groups, teammate profiles, public rating (or "Newcomer — < 3 ratings"), human-readable `score_breakdown`, and **Accept / Reject** buttons.
5. **TeamChatPage**: Active team workspace with E2E encrypted messaging and a **Leave Team** button.
6. **FeedbackPage**: Post-departure rating form (1–5 score + structured tags) for eligible teammates.

## 2. Client-Side E2E Encryption (`client/src/crypto/e2e.js`)
- Use the browser's native **Web Crypto API** (`window.crypto.subtle`).
- Generate an ECDH / RSA-OAEP device keypair on registration; upload only `public_key` to `/api/keys`, keeping the private key in browser IndexedDB/local storage.
- For each active team, establish a symmetric **AES-GCM (256-bit)** team key wrapped per member's public key.
- Before `POST /api/teams/:id/messages`, encrypt plaintext locally with AES-GCM + random 12-byte `nonce`, sending ONLY `{ ciphertext, nonce, key_version }` to Node.js.
- When `key_version` increments (after a member leaves), generate and distribute a new AES-GCM key to remaining members only.
