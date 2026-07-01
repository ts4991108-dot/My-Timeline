-- My Timeline: initial schema + row-level security
-- Privacy is enforced at the database layer (RLS), not just in app code.
-- See README.md / spec section 5 for the design rationale.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.users (
  id uuid primary key default gen_random_uuid(),
  auth_id uuid not null references auth.users (id) on delete cascade,
  display_name text,
  email text,
  avatar_url text,
  created_at timestamptz not null default now(),
  unique (auth_id)
);

-- One primary timeline per user at MVP, modeled as its own entity so a user
-- can later own additional timelines (e.g. a child's timeline).
create table public.timelines (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users (id) on delete cascade,
  title text not null default 'My Timeline',
  created_at timestamptz not null default now()
);

-- user_id is nullable to support inviting someone by email before they have
-- an account; it gets backfilled (see handle_new_auth_user) once they sign
-- up, at which point they can accept the invite.
create table public.timeline_access (
  id uuid primary key default gen_random_uuid(),
  timeline_id uuid not null references public.timelines (id) on delete cascade,
  user_id uuid references public.users (id) on delete cascade,
  role text not null check (role in ('owner', 'contributor', 'viewer')),
  invite_email text,
  invited_by uuid references public.users (id),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked')),
  created_at timestamptz not null default now(),
  check (user_id is not null or invite_email is not null)
);

create unique index timeline_access_user_unique
  on public.timeline_access (timeline_id, user_id)
  where user_id is not null;

create unique index timeline_access_invite_email_unique
  on public.timeline_access (timeline_id, lower(invite_email))
  where user_id is null and invite_email is not null;

create table public.events (
  id uuid primary key default gen_random_uuid(),
  timeline_id uuid not null references public.timelines (id) on delete cascade,
  title text not null,
  start_date date not null,
  end_date date not null,
  created_by uuid not null references public.users (id),
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create table public.entries (
  id uuid primary key default gen_random_uuid(),
  timeline_id uuid not null references public.timelines (id) on delete cascade,
  event_id uuid references public.events (id) on delete set null,
  entry_date date not null,
  caption text,
  created_by uuid not null references public.users (id),
  created_at timestamptz not null default now()
);

create table public.media (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.entries (id) on delete cascade,
  storage_path text not null,
  thumbnail_path text,
  media_type text not null check (media_type in ('photo', 'video')),
  duration_seconds int,
  created_at timestamptz not null default now()
);

create index entries_timeline_date_idx on public.entries (timeline_id, entry_date desc);
create index events_timeline_start_idx on public.events (timeline_id, start_date desc);
create index media_entry_idx on public.media (entry_id);
create index timeline_access_user_idx on public.timeline_access (user_id, status);

-- ---------------------------------------------------------------------------
-- Helper functions (SECURITY DEFINER so they can evaluate access without
-- triggering recursive RLS checks on the tables they read).
-- ---------------------------------------------------------------------------

create or replace function public.current_user_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.users where auth_id = auth.uid();
$$;

create or replace function public.is_timeline_owner(_timeline_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.timelines t
    where t.id = _timeline_id
    and t.owner_id = public.current_user_id()
  );
$$;

-- true if the current user is the owner OR an accepted viewer/contributor
create or replace function public.has_timeline_access(_timeline_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_timeline_owner(_timeline_id)
  or exists (
    select 1 from public.timeline_access ta
    where ta.timeline_id = _timeline_id
    and ta.user_id = public.current_user_id()
    and ta.status = 'accepted'
  );
$$;

-- true if the current user is the owner OR an accepted contributor
create or replace function public.can_contribute(_timeline_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_timeline_owner(_timeline_id)
  or exists (
    select 1 from public.timeline_access ta
    where ta.timeline_id = _timeline_id
    and ta.user_id = public.current_user_id()
    and ta.role = 'contributor'
    and ta.status = 'accepted'
  );
$$;

-- ---------------------------------------------------------------------------
-- New-user provisioning: auto-create a public.users row and a default
-- timeline (with an implicit 'owner' access row) whenever someone signs up.
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  new_user_id uuid;
  new_timeline_id uuid;
begin
  insert into public.users (auth_id, email, display_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'display_name', new.email))
  returning id into new_user_id;

  insert into public.timelines (owner_id, title)
  values (new_user_id, 'My Timeline')
  returning id into new_timeline_id;

  insert into public.timeline_access (timeline_id, user_id, role, status, invited_by)
  values (new_timeline_id, new_user_id, 'owner', 'accepted', new_user_id);

  -- link up any pending invites sent to this email before they signed up
  update public.timeline_access
  set user_id = new_user_id
  where user_id is null
  and invite_email is not null
  and lower(invite_email) = lower(new.email);

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- ---------------------------------------------------------------------------
-- Invite / revoke RPCs. Invite lookups need to resolve an arbitrary email to
-- a user id, which the invite_email would not otherwise be able to see under
-- normal RLS, so this runs as SECURITY DEFINER with an explicit owner check.
-- ---------------------------------------------------------------------------

create or replace function public.invite_to_timeline(_timeline_id uuid, _email text, _role text)
returns public.timeline_access
language plpgsql
security definer
set search_path = public
as $$
declare
  invitee_id uuid;
  result public.timeline_access;
begin
  if not public.is_timeline_owner(_timeline_id) then
    raise exception 'only the timeline owner can invite';
  end if;

  if _role not in ('contributor', 'viewer') then
    raise exception 'invalid role: %', _role;
  end if;

  select id into invitee_id from public.users where lower(email) = lower(_email);

  if invitee_id is not null then
    select * into result from public.timeline_access
    where timeline_id = _timeline_id and user_id = invitee_id;
  else
    select * into result from public.timeline_access
    where timeline_id = _timeline_id and user_id is null and lower(invite_email) = lower(_email);
  end if;

  if result.id is not null then
    -- row already existed (re-invite): update role/status instead
    update public.timeline_access
    set role = _role, status = 'pending', invited_by = public.current_user_id()
    where id = result.id
    returning * into result;
  else
    insert into public.timeline_access (timeline_id, user_id, invite_email, role, status, invited_by)
    values (_timeline_id, invitee_id, _email, _role, 'pending', public.current_user_id())
    returning * into result;
  end if;

  return result;
end;
$$;

create or replace function public.revoke_timeline_access(_timeline_id uuid, _access_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_timeline_owner(_timeline_id) then
    raise exception 'only the timeline owner can revoke access';
  end if;

  update public.timeline_access
  set status = 'revoked'
  where id = _access_id and timeline_id = _timeline_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.users enable row level security;
alter table public.timelines enable row level security;
alter table public.timeline_access enable row level security;
alter table public.events enable row level security;
alter table public.entries enable row level security;
alter table public.media enable row level security;

-- users: you can see your own row, and the rows of anyone you share a
-- timeline with (so names/avatars can be shown in the sharing UI).
create policy "users_select" on public.users
for select
using (
  auth_id = auth.uid()
  or exists (
    select 1 from public.timeline_access mine
    join public.timeline_access theirs on theirs.timeline_id = mine.timeline_id
    where mine.user_id = public.current_user_id()
    and theirs.user_id = public.users.id
  )
);

create policy "users_update_self" on public.users
for update
using (auth_id = auth.uid())
with check (auth_id = auth.uid());

-- timelines: owner or anyone with accepted access can view.
create policy "timelines_select" on public.timelines
for select
using (owner_id = public.current_user_id() or public.has_timeline_access(id));

create policy "timelines_update_owner" on public.timelines
for update
using (owner_id = public.current_user_id())
with check (owner_id = public.current_user_id());

create policy "timelines_delete_owner" on public.timelines
for delete
using (owner_id = public.current_user_id());

-- timeline_access: you can see your own membership rows, or (if you own the
-- timeline) every membership row for it.
create policy "timeline_access_select" on public.timeline_access
for select
using (
  user_id = public.current_user_id()
  or public.is_timeline_owner(timeline_id)
);

-- only the owner manages invites/roles/revocation
create policy "timeline_access_owner_manage" on public.timeline_access
for all
using (public.is_timeline_owner(timeline_id))
with check (public.is_timeline_owner(timeline_id));

-- an invitee may accept their own pending invite (pending -> accepted only)
create policy "timeline_access_accept_own_invite" on public.timeline_access
for update
using (user_id = public.current_user_id() and status = 'pending')
with check (user_id = public.current_user_id() and status = 'accepted');

-- events: visible to anyone with access; only owner/contributor can create;
-- only the creator or the owner can modify/delete.
create policy "events_select" on public.events
for select
using (public.has_timeline_access(timeline_id));

create policy "events_insert" on public.events
for insert
with check (public.can_contribute(timeline_id) and created_by = public.current_user_id());

create policy "events_update" on public.events
for update
using (created_by = public.current_user_id() or public.is_timeline_owner(timeline_id))
with check (public.has_timeline_access(timeline_id));

create policy "events_delete" on public.events
for delete
using (created_by = public.current_user_id() or public.is_timeline_owner(timeline_id));

-- entries: same shape as events.
create policy "entries_select" on public.entries
for select
using (public.has_timeline_access(timeline_id));

create policy "entries_insert" on public.entries
for insert
with check (public.can_contribute(timeline_id) and created_by = public.current_user_id());

create policy "entries_update" on public.entries
for update
using (created_by = public.current_user_id() or public.is_timeline_owner(timeline_id))
with check (public.has_timeline_access(timeline_id));

create policy "entries_delete" on public.entries
for delete
using (created_by = public.current_user_id() or public.is_timeline_owner(timeline_id));

-- media: gated through its parent entry.
create policy "media_select" on public.media
for select
using (
  exists (
    select 1 from public.entries e
    where e.id = media.entry_id
    and public.has_timeline_access(e.timeline_id)
  )
);

create policy "media_insert" on public.media
for insert
with check (
  exists (
    select 1 from public.entries e
    where e.id = media.entry_id
    and e.created_by = public.current_user_id()
    and public.can_contribute(e.timeline_id)
  )
);

create policy "media_delete" on public.media
for delete
using (
  exists (
    select 1 from public.entries e
    where e.id = media.entry_id
    and (e.created_by = public.current_user_id() or public.is_timeline_owner(e.timeline_id))
  )
);

-- ---------------------------------------------------------------------------
-- Storage: private media bucket. Objects are keyed as
-- "<timeline_id>/<entry_id>/<filename>" so access can be checked against
-- the same timeline_access rules used for the `entries` table.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('media', 'media', false)
on conflict (id) do nothing;

create policy "media_bucket_select" on storage.objects
for select
using (
  bucket_id = 'media'
  and public.has_timeline_access((storage.foldername(name))[1]::uuid)
);

create policy "media_bucket_insert" on storage.objects
for insert
with check (
  bucket_id = 'media'
  and public.can_contribute((storage.foldername(name))[1]::uuid)
);

create policy "media_bucket_delete" on storage.objects
for delete
using (
  bucket_id = 'media'
  and (
    public.is_timeline_owner((storage.foldername(name))[1]::uuid)
    or owner = auth.uid()
  )
);
