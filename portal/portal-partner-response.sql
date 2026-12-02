alter table public.portal_submissions
  add column partner_response text check (char_length(partner_response) <= 10000);

create schema if not exists portal_private;
revoke all on schema portal_private from public, anon, authenticated;
grant usage on schema portal_private to authenticated;

create function portal_private.respond_to_submission(
  submission_id uuid, expected_note text, response_note text, listening_link text, press_link text
) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  message text := nullif(btrim(response_note), '');
  listening text := nullif(btrim(listening_link), '');
  press text := nullif(btrim(press_link), '');
begin
  if account_id is null then return false; end if;
  if message is null and listening is null and press is null then
    raise exception 'Add a note or a link.';
  end if;
  if char_length(message) > 10000
    or (listening is not null and (char_length(listening) > 2048 or listening !~ '^https://[^[:space:]]+$'))
    or (press is not null and (char_length(press) > 2048 or press !~ '^https://[^[:space:]]+$')) then
    raise exception 'Invalid note or HTTPS link.';
  end if;

  update public.portal_submissions s
  set partner_response = message,
      listening_url = coalesce(listening, s.listening_url),
      press_materials_url = coalesce(press, s.press_materials_url),
      status = 'in_review'
  where s.id = submission_id
    and s.status = 'needs_info'
    and s.response_to_submitter is not distinct from expected_note
    and exists (select 1 from public.portal_organization_members m
      where m.organization_id = s.organization_id and m.user_id = account_id)
    and exists (select 1 from public.portal_organization_artists a
      where a.organization_id = s.organization_id and a.artist_id = s.artist_id);
  return found;
end;
$$;
revoke execute on function portal_private.respond_to_submission(uuid,text,text,text,text) from public, anon;
grant execute on function portal_private.respond_to_submission(uuid,text,text,text,text) to authenticated;

create function public.portal_respond_to_submission(
  submission_id uuid, expected_note text, response_note text, listening_link text, press_link text
) returns boolean
language sql security invoker set search_path = ''
as $$
  select portal_private.respond_to_submission(submission_id, expected_note, response_note, listening_link, press_link);
$$;
revoke execute on function public.portal_respond_to_submission(uuid,text,text,text,text) from public, anon;
grant execute on function public.portal_respond_to_submission(uuid,text,text,text,text) to authenticated;
