create table public.portal_coverage_snapshots (
  submission_id uuid primary key references public.portal_submissions(id) on delete cascade,
  coverage_url text not null,
  wordpress_post_id bigint not null check (wordpress_post_id > 0),
  views_7d bigint not null check (views_7d >= 0),
  views_30d bigint not null check (views_30d >= views_7d),
  period_end date not null
);
alter table public.portal_coverage_snapshots enable row level security;
revoke all on public.portal_coverage_snapshots from public, anon, authenticated;
grant select on public.portal_coverage_snapshots to authenticated;
create policy "Read stats for visible published coverage" on public.portal_coverage_snapshots
  for select to authenticated using (
    exists (select 1 from public.portal_submissions s
      where s.id = submission_id and s.status = 'published'
        and exists (select 1 from public.portal_organization_members m
          where m.organization_id = s.organization_id and m.user_id = (select auth.uid()))
        and exists (select 1 from public.portal_organization_artists a
          where a.organization_id = s.organization_id and a.artist_id = s.artist_id)
        and s.coverage_channel = 'website' and s.coverage_url = portal_coverage_snapshots.coverage_url)
  );
