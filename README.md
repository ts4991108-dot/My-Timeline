# My Timeline

A private, date-based timeline of your life — photos and videos attached to
specific dates and events, shareable on your terms with **Viewer** or
**Contributor** access.

Private by default. Nothing is public or discoverable; access is granted
per-person and can be revoked at any time.

## Stack

- **Expo (React Native, TypeScript)** — iOS + Android from one codebase
- **Supabase** — Postgres, Auth, Storage, all access enforced via Row-Level Security
- **React Navigation** — bottom tabs (My Timeline / Shared with Me / Settings) nested in a root stack for detail screens

## Project structure

```
/app
  /screens        # Onboarding, MyTimeline, AddEntry, EntryDetail, EventView, SharingAccess, SharedWithMe, Settings
  /components      # MediaThumbnail, FullMediaView, TimelineFeed
  /navigation      # AuthStack, MainTabs, AppNavigator, RootNavigator
  /services        # Supabase-backed data access (auth, timelines, entries, events, media, access, users)
  /hooks           # useAuth (session context)
  /types           # Database row types + the Supabase typed-client schema
/supabase
  /migrations      # schema + RLS policies (0001_init.sql)
```

## Setup

1. Install dependencies:
   ```
   npm install
   ```
2. Create a Supabase project, then run the migration in
   `supabase/migrations/0001_init.sql` against it (via the SQL editor or the
   Supabase CLI: `supabase db push`). This creates the schema, the
   `media` storage bucket, and every RLS policy — access control is enforced
   at the database layer, not just in the app.
3. Copy `.env.example` to `.env` and fill in your project's URL and anon key:
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   ```
4. Start the app:
   ```
   npm start
   ```

## How access control works

Every table (`entries`, `media`, `events`, `timeline_access`) is gated by
Postgres RLS policies keyed off `timeline_access`: a timeline owner has full
control, a **contributor** can add entries, and a **viewer** can only read.
Media lives in a private Storage bucket and is only ever served through
short-lived signed URLs (`getSignedMediaUrl` in `app/services/media.ts`) —
there are no public file URLs.

Inviting and revoking access go through two `SECURITY DEFINER` RPCs
(`invite_to_timeline`, `revoke_timeline_access`) so an owner can invite by
email — including someone who hasn't signed up yet — without being able to
browse the full user table. When that person eventually creates an account,
their pending invite is linked automatically (see `handle_new_auth_user` in
the migration).

## What's not built yet

This is an MVP scaffold per the build spec: the core loops (auth, add entry,
timeline scroll, events, sharing) are wired end-to-end against Supabase.
Still open before shipping:

- Server-side media compression/thumbnailing (currently uploads the
  original file; add an Edge Function for this)
- Push notifications for invites/new entries (Expo Notifications)
- Full account deletion (needs a service-role Edge Function to also purge
  Storage objects — the Settings screen has a placeholder for this)
- App store assets, privacy policy, and legal review of the minors'-data
  consent flow mentioned in the spec
