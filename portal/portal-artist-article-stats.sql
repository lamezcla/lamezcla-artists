create table public.portal_artist_article_stats (
  artist_id uuid not null references public.portal_artists(id) on delete cascade,
  wordpress_post_id bigint not null check (wordpress_post_id > 0),
  title text not null,
  article_url text not null check (article_url ~ '^https://lamezcla[.]com/[^[:space:]]+$'),
  published_on date not null,
  views_7d bigint not null check (views_7d >= 0),
  views_30d bigint not null check (views_30d >= views_7d),
  lifetime_views bigint not null check (lifetime_views >= views_30d),
  period_end date not null,
  primary key (artist_id, wordpress_post_id)
);
alter table public.portal_artist_article_stats enable row level security;
revoke all on public.portal_artist_article_stats from public, anon, authenticated;
grant select on public.portal_artist_article_stats to authenticated;
create policy "Approved roster members read matched article stats"
  on public.portal_artist_article_stats for select to authenticated using (
    exists (
      select 1 from public.portal_organization_artists a
      join public.portal_organization_members m on m.organization_id = a.organization_id
      where a.artist_id = portal_artist_article_stats.artist_id
        and m.user_id = (select auth.uid())
    )
  );
