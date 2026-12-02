create table public.portal_artist_app_tracks (
  artist_id uuid not null references public.portal_artists(id) on delete cascade,
  sound_id bigint not null check (sound_id > 0),
  primary key (artist_id, sound_id)
);
alter table public.portal_artist_app_tracks enable row level security;
revoke all on public.portal_artist_app_tracks from public, anon, authenticated;
grant select on public.portal_artist_app_tracks to authenticated;
create policy "Approved roster members read matched app tracks"
  on public.portal_artist_app_tracks for select to authenticated using (
    exists (
      select 1 from public.portal_organization_artists a
      join public.portal_organization_members m on m.organization_id = a.organization_id
      where a.artist_id = portal_artist_app_tracks.artist_id
        and m.user_id = (select auth.uid())
    )
  );
