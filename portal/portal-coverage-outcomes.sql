alter table public.portal_submissions
  add column coverage_channel text,
  add column coverage_url text,
  drop constraint portal_submissions_status_check,
  add constraint portal_submissions_status_check check (
    status in ('submitted', 'in_review', 'needs_info', 'reviewed', 'closed')
    or (purpose = 'editorial' and status in ('selected_for_coverage', 'published'))
    or (purpose = 'paid_campaign' and status in ('proposal_sent', 'booked'))
  ),
  add constraint portal_submissions_coverage_check check (
    (status = 'published' and coverage_channel is not null
      and coverage_channel in ('website', 'app')
      and coverage_url is not null and length(coverage_url) <= 2048
      and coverage_url ~ '^https://[^[:space:]]+$')
    or (status <> 'published' and coverage_channel is null and coverage_url is null)
  );

grant update (coverage_channel, coverage_url) on public.portal_submissions to authenticated;
