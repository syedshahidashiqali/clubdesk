create or replace function public.assign_test_account_membership()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_club_id uuid;
begin
  if new.email = 'syedshahid1215@gmail.com' then
    select id into target_club_id
    from public.clubs
    where slug = 'zwaluwen';
  elsif new.email = 'shahidashiqali1@gmail.com' then
    select id into target_club_id
    from public.clubs
    where slug = 'rietveld';
  else
    return new;
  end;

  if target_club_id is not null then
    insert into public.memberships (user_id, club_id, role)
    values (new.id, target_club_id, 'admin')
    on conflict (user_id, club_id) do update set role = 'admin';
  end;
  return new;
end;
$$;

revoke all on function public.assign_test_account_membership() from public, anon;
grant execute on function public.assign_test_account_membership() to authenticated;

drop trigger if exists assign_test_account_membership on auth.users;
create trigger assign_test_account_membership
  after insert or update of email on auth.users
  for each row execute function public.assign_test_account_membership();

update auth.users
set email_confirmed_at = coalesce(email_confirmed_at, now()),
    updated_at = now()
where email in (
  'syedshahid1215@gmail.com',
  'shahidashiqali1@gmail.com'
);

insert into public.memberships (user_id, club_id, role)
select u.id, c.id, 'admin'
from auth.users u
join public.clubs c on (
  (u.email = 'syedshahid1215@gmail.com' and c.slug = 'zwaluwen')
  or (u.email = 'shahidashiqali1@gmail.com' and c.slug = 'rietveld')
)
on conflict (user_id, club_id) do update set role = 'admin';
