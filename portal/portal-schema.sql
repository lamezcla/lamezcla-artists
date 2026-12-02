begin;

create table public.portal_artists (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 200),
  wordpress_tag_id bigint unique check (wordpress_tag_id > 0)
);

create table public.portal_artist_access (
  user_id uuid references auth.users(id) on delete cascade,
  artist_id uuid references public.portal_artists(id) on delete cascade,
  primary key (user_id, artist_id)
);
create index portal_artist_access_artist_idx on public.portal_artist_access (artist_id);

create table public.portal_staff (
  user_id uuid primary key references auth.users(id) on delete cascade
);


create table public.portal_organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 200),
  kind text not null check (kind in ('label', 'management', 'publicity', 'distribution', 'other')),
  website_url text,
  logo_url text,
  press_email text check (length(press_email) <= 254)
);

create table public.portal_organization_members (
  organization_id uuid references public.portal_organizations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  role text not null check (role in ('admin', 'member')),
  primary key (organization_id, user_id)
);
create index portal_organization_members_user_idx on public.portal_organization_members (user_id);

create table public.portal_organization_artists (
  organization_id uuid references public.portal_organizations(id) on delete cascade,
  artist_id uuid references public.portal_artists(id) on delete cascade,
  primary key (organization_id, artist_id)
);
create index portal_organization_artists_artist_idx on public.portal_organization_artists (artist_id);

-- A pending request never grants access. LaMezcla records a decision and,
-- for approvals, adds the roster assignment in the same admin transaction.
create table public.portal_roster_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.portal_organizations(id) on delete cascade,
  requested_by uuid default auth.uid() references auth.users(id) on delete set null,
  artist_id uuid references public.portal_artists(id),
  proposed_artist_name text check (length(btrim(proposed_artist_name)) between 1 and 200),
  proof_url text check (length(proof_url) <= 2048 and proof_url ~ '^https://[^[:space:]]+$'),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  created_at timestamptz not null default now(),
  check (num_nonnulls(artist_id, proposed_artist_name) = 1)
);
create index portal_roster_requests_org_idx on public.portal_roster_requests (organization_id);

create table public.portal_submissions (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references public.portal_artists(id),
  organization_id uuid references public.portal_organizations(id),
  submitted_by uuid default auth.uid() references auth.users(id) on delete set null,
  kind text not null check (kind in ('single', 'ep', 'album', 'video', 'tour', 'event', 'announcement', 'other')),
  purpose text not null default 'editorial' check (purpose in ('editorial', 'paid_campaign')),
  title text not null check (length(btrim(title)) between 1 and 250),
  notes text not null default '' check (length(notes) <= 10000),
  announcement_date date,
  release_or_event_date date,
  embargo_until timestamptz,
  listening_url text check (length(listening_url) <= 2048 and listening_url ~ '^https://[^[:space:]]+$'),
  press_materials_url text check (length(press_materials_url) <= 2048 and press_materials_url ~ '^https://[^[:space:]]+$'),
  status text not null default 'submitted' check (status in ('submitted', 'in_review', 'needs_info', 'reviewed')),
  response_to_submitter text check (length(response_to_submitter) <= 10000),
  created_at timestamptz not null default now()
);
create index portal_submissions_artist_created_idx on public.portal_submissions (artist_id, created_at desc);
create index portal_submissions_org_idx on public.portal_submissions (organization_id);
create index portal_submissions_submitter_idx on public.portal_submissions (submitted_by);

alter table public.portal_artists enable row level security;
alter table public.portal_artist_access enable row level security;
alter table public.portal_staff enable row level security;
alter table public.portal_submissions enable row level security;

revoke all on public.portal_artists, public.portal_artist_access, public.portal_staff,
  public.portal_submissions from public, anon, authenticated;

grant select on public.portal_artists, public.portal_artist_access, public.portal_staff,
  public.portal_submissions to authenticated;
grant insert (artist_id, organization_id, kind, purpose, title, notes, announcement_date, release_or_event_date,
  embargo_until, listening_url, press_materials_url) on public.portal_submissions to authenticated;
grant update (status, response_to_submitter) on public.portal_submissions to authenticated;

create policy "Users read their own roster grants" on public.portal_artist_access
  for select to authenticated using (user_id = (select auth.uid()));

create policy "Staff read their own staff grant" on public.portal_staff
  for select to authenticated using (user_id = (select auth.uid()));


alter table public.portal_organizations enable row level security;
alter table public.portal_organization_members enable row level security;
alter table public.portal_organization_artists enable row level security;
alter table public.portal_roster_requests enable row level security;
revoke all on public.portal_organizations,
  public.portal_organization_members,
  public.portal_organization_artists,
  public.portal_roster_requests from public, anon, authenticated;
grant select on public.portal_organizations,
  public.portal_organization_members,
  public.portal_organization_artists,
  public.portal_roster_requests to authenticated;
grant update (name, kind, website_url, logo_url, press_email) on public.portal_organizations to authenticated;
grant insert (organization_id, artist_id, proposed_artist_name, proof_url) on public.portal_roster_requests to authenticated;

create policy "Users read their organization memberships" on public.portal_organization_members
  for select to authenticated using (user_id = (select auth.uid()));

create policy "Members and staff read organizations" on public.portal_organizations
  for select to authenticated using (
    id in (select organization_id from public.portal_organization_members)
    or exists (select 1 from public.portal_staff)
  );

create policy "Organization admins edit their profile" on public.portal_organizations
  for update to authenticated
  using (id in (select organization_id from public.portal_organization_members where role = 'admin'))
  with check (id in (select organization_id from public.portal_organization_members where role = 'admin'));

create policy "Members and staff read organization rosters" on public.portal_organization_artists
  for select to authenticated using (
    organization_id in (select organization_id from public.portal_organization_members)
    or exists (select 1 from public.portal_staff)
  );

create policy "Members and staff read roster requests" on public.portal_roster_requests
  for select to authenticated using (
    organization_id in (select organization_id from public.portal_organization_members)
    or exists (select 1 from public.portal_staff)
  );

create policy "Organization admins request roster additions" on public.portal_roster_requests
  for insert to authenticated with check (
    requested_by = (select auth.uid())
    and organization_id in (select organization_id from public.portal_organization_members where role = 'admin')
  );

create policy "Users read their assigned artists and staff read all artists" on public.portal_artists
  for select to authenticated using (
    exists (select 1 from public.portal_staff where user_id = (select auth.uid()))
    or id in (select artist_id from public.portal_artist_access where user_id = (select auth.uid()))
    or id in (select artist_id from public.portal_organization_artists)
  );

create policy "Submitters, approved organization teams, and staff read submissions" on public.portal_submissions
  for select to authenticated using (
    exists (select 1 from public.portal_staff)
    or (
      (organization_id is null
        and submitted_by = (select auth.uid())
        and artist_id in (select artist_id from public.portal_artist_access))
      or (organization_id in (select organization_id from public.portal_organization_members)
        and (organization_id, artist_id) in
          (select organization_id, artist_id from public.portal_organization_artists))
    )
  );

create policy "Users submit only for assigned artists" on public.portal_submissions
  for insert to authenticated with check (
    submitted_by = (select auth.uid())
    and (
      (organization_id is null
        and submitted_by = (select auth.uid())
        and artist_id in (select artist_id from public.portal_artist_access))
      or (organization_id in (select organization_id from public.portal_organization_members)
        and (organization_id, artist_id) in
          (select organization_id, artist_id from public.portal_organization_artists))
    )
  );

create policy "Staff update submission review fields" on public.portal_submissions
  for update to authenticated
  using (exists (select 1 from public.portal_staff where user_id = (select auth.uid())))
  with check (exists (select 1 from public.portal_staff where user_id = (select auth.uid())));

commit;
