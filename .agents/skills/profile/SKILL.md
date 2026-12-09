---
name: profile-avatar
description: Implements profile picture upload via Supabase Storage and 3-tier visibility enforcement ('public', 'team_only', 'selected_people').
---

# Profile Picture & 3-Tier Visibility Spec

## 1. Database & Storage (Already Applied in Supabase)
- User table (`profiles` / `users`) has:
  - `avatar_url` (TEXT NULL)
  - `avatar_visibility` (`'public' | 'team_only' | 'selected_people'`, default `'public'`)
- Allow-list table `avatar_allowed_viewers(owner_user_id, viewer_user_id)` stores permitted viewers when `avatar_visibility = 'selected_people'`.
- Private Supabase Storage bucket named `avatars` stores uploaded images at `avatars/{userId}`.

## 2. Node.js Backend Rules
- **Upload Route (`POST /api/profile/avatar`)**:
  - Accept JPEG, PNG, or WEBP images (max 2MB), upload to Supabase Storage `avatars/{userId}`, update `avatar_url` and `avatar_visibility` on the user record, and replace rows in `avatar_allowed_viewers` when `'selected_people'` is selected.
- **Server-Side Visibility Helper (`getVisibleAvatar(targetUser, requesterId)`)**:
  - Apply on every profile, recommendation, and team member endpoint.
  - Return a signed Supabase Storage URL ONLY if:
    1. `requesterId === targetUser.id`, OR
    2. `targetUser.avatar_visibility === 'public'`, OR
    3. `targetUser.avatar_visibility === 'team_only'` AND both users share an active team in the team memberships table, OR
    4. `targetUser.avatar_visibility === 'selected_people'` AND `(targetUser.id, requesterId)` exists in `avatar_allowed_viewers`.
  - Otherwise return `avatar_url: null` (never leak raw storage paths to unauthorized users).

## 3. React Frontend Rules
- On the Profile page, add an image picker with live preview and a 3-option visibility selector:
  - **Open to All (`public`)**
  - **Only Team Members (`team_only`)**
  - **Only Selected People (`selected_people`)** — displays a searchable multi-select user picker to choose allowed viewers.
- Render the user's `avatar_url` across profile, recommendation, and team chat components, falling back to an initials avatar whenever `avatar_url` is `null`.
