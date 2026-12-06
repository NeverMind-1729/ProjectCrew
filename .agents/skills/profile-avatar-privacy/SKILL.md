---
name: profile-avatar-privacy
description: Adds profile picture upload and audience visibility controls ('public' vs 'team_only') to ProjectCrew profiles.
---

# Profile Picture & Visibility Control Feature

## 1. Inspect Existing Codebase First
Before writing code, inspect the existing `/server` (or API routes), `/client` profile components, and Supabase setup to match the exact patterns, auth middleware, and table/column names already implemented by the team.

## 2. Database & Storage Migration (`server/db/migrations/002_profile_avatar_privacy.sql`)
- Do NOT drop existing tables. Generate an idempotent SQL migration:
  1. Alter `users` (or the existing profile table) to add:
     - `avatar_url TEXT NULL`
     - `avatar_visibility TEXT NOT NULL DEFAULT 'team_only' CHECK (avatar_visibility IN ('public', 'team_only'))`
  2. Create a Supabase Storage bucket named `avatars` (or store validated image URLs/uploads via a server endpoint that enforces `<= 2MB` and `image/jpeg`, `image/png`, `image/webp` MIME types).
  3. Add Row Level Security (RLS) / API authorization rules so:
     - Only the profile owner can upload/update/delete their own `avatar_url` and `avatar_visibility`.
     - If `avatar_visibility = 'public'`, any authenticated user can view `avatar_url`.
     - If `avatar_visibility = 'team_only'`, ONLY the profile owner and users who share an active team membership (`memberships.left_at IS NULL` on the same `team_id`) may receive `avatar_url`.

## 3. Backend API Enforcement
- **Upload / Update Endpoint**: Validate file type and size server-side; save to Supabase Storage and update `avatar_url` + `avatar_visibility`.
- **Profile Read / Search / Recommendation Responses**: Strip/nullify `avatar_url` on the server whenever `avatar_visibility === 'team_only'` AND the requesting user is neither the profile owner nor an active teammate (do NOT rely only on hiding the `<img>` tag in React).

## 4. Frontend Profile UI
- In the Profile / Edit Profile screen, add:
  1. Circular avatar preview with upload / remove controls.
  2. Visibility selector toggle/radio: **"Anyone on ProjectCrew"** (`public`) vs. **"Team Members Only"** (`team_only`).
- Across Recommendation cards, Search results, and Team Chat, render the avatar when `avatar_url` is returned, or fall back cleanly to the user's initials badge when `avatar_url` is `null` (private).

## 5. Verification
- Test both visibility modes: confirm a non-teammate API request receives `avatar_url: null` when set to `team_only`, while an active teammate receives the valid URL.
