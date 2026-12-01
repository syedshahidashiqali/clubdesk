create extension if not exists pgcrypto;

create table public.clubs (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  created_at timestamptz not null default now()
);

insert into public.clubs (id, slug, name)
values
  ('e7a9d05e-f980-4bad-bde8-f661d9bc2051', 'zwaluwen', 'VV De Zwaluwen'),
  ('a38d33e2-faf7-4a2d-b004-2e5e3b68ab62', 'rietveld', 'HC Rietveld')
on conflict (slug) do update set name = excluded.name;

create table public.memberships (
  user_id uuid not null references auth.users(id) on delete cascade,
  club_id uuid not null references public.clubs(id) on delete cascade,
  role text not null check (role in ('admin', 'volunteer')),
  created_at timestamptz not null default now(),
  primary key (user_id, club_id)
);

create table public.mailboxes (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null unique references public.clubs(id) on delete cascade,
  provider text not null check (provider = 'google'),
  account_email text not null,
  gmail_label_id text not null,
  refresh_token_ciphertext text not null,
  connected_by uuid not null references auth.users(id),
  connected_at timestamptz not null default now(),
  last_synced_at timestamptz
);

create table public.email_messages (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  mailbox_id uuid not null references public.mailboxes(id) on delete cascade,
  provider_message_id text not null,
  sender_name text not null default '',
  sender_email text not null default '',
  subject text not null default '(no subject)',
  received_at timestamptz not null,
  snippet text not null default '',
  body_ciphertext text not null,
  analysis jsonb,
  is_restricted boolean not null default false,
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  unique (mailbox_id, provider_message_id)
);

create table public.email_drafts (
  email_id uuid primary key references public.email_messages(id) on delete cascade,
  club_id uuid not null references public.clubs(id) on delete cascade,
  body text not null check (length(body) <= 10000),
  status text not null default 'draft' check (status in ('draft', 'approved')),
  created_by uuid not null references auth.users(id),
  approved_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  check ((status = 'approved') = (approved_by is not null))
);

create table public.audit_events (
  id bigint generated always as identity primary key,
  club_id uuid not null references public.clubs(id) on delete cascade,
  actor_id uuid not null references auth.users(id),
  email_id uuid references public.email_messages(id) on delete set null,
  action text not null check (action in ('draft_saved', 'draft_approved', 'mailbox_connected', 'mailbox_synced')),
  created_at timestamptz not null default now()
);

create index email_messages_club_received_idx
  on public.email_messages (club_id, received_at desc);
create index email_messages_pending_ai_idx
  on public.email_messages (club_id, received_at desc)
  where analysis is null;

create function public.is_club_member(target_club_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships m
    where m.user_id = (select auth.uid())
      and m.club_id = target_club_id
  );
$$;

create function public.is_club_admin(target_club_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships m
    where m.user_id = (select auth.uid())
      and m.club_id = target_club_id
      and m.role = 'admin'
  );
$$;

revoke all on function public.is_club_member(uuid) from public, anon;
revoke all on function public.is_club_admin(uuid) from public, anon;
grant execute on function public.is_club_member(uuid) to authenticated;
grant execute on function public.is_club_admin(uuid) to authenticated;

alter table public.clubs enable row level security;
alter table public.memberships enable row level security;
alter table public.mailboxes enable row level security;
alter table public.email_messages enable row level security;
alter table public.email_drafts enable row level security;
alter table public.audit_events enable row level security;

create policy "Club members can view their clubs"
  on public.clubs for select to authenticated
  using ((select public.is_club_member(id)));

create policy "Users can view their own memberships"
  on public.memberships for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Club admins can view mailbox connection"
  on public.mailboxes for select to authenticated
  using ((select public.is_club_admin(club_id)));
create policy "Club admins can connect mailbox"
  on public.mailboxes for insert to authenticated
  with check (
    (select public.is_club_admin(club_id))
    and connected_by = (select auth.uid())
  );
create policy "Club admins can update mailbox connection"
  on public.mailboxes for update to authenticated
  using ((select public.is_club_admin(club_id)))
  with check ((select public.is_club_admin(club_id)));
create policy "Club admins can disconnect mailbox"
  on public.mailboxes for delete to authenticated
  using ((select public.is_club_admin(club_id)));

create policy "Club members can view inbox"
  on public.email_messages for select to authenticated
  using (
    (select public.is_club_member(club_id))
    and (not is_restricted or (select public.is_club_admin(club_id)))
  );
create policy "Club admins can sync inbox"
  on public.email_messages for insert to authenticated
  with check ((select public.is_club_admin(club_id)));
create policy "Club admins can update inbox"
  on public.email_messages for update to authenticated
  using ((select public.is_club_admin(club_id)))
  with check ((select public.is_club_admin(club_id)));

create policy "Club members can view drafts"
  on public.email_drafts for select to authenticated
  using (
    (select public.is_club_member(club_id))
    and exists (
      select 1
      from public.email_messages e
      where e.id = email_id
        and (not e.is_restricted or (select public.is_club_admin(e.club_id)))
    )
  );
create policy "Club members can create drafts"
  on public.email_drafts for insert to authenticated
  with check (
    (select public.is_club_member(club_id))
    and created_by = (select auth.uid())
    and (approved_by is null or approved_by = (select auth.uid()))
    and exists (
      select 1
      from public.email_messages e
      where e.id = email_drafts.email_id
        and e.club_id = email_drafts.club_id
        and (not e.is_restricted or (select public.is_club_admin(e.club_id)))
    )
  );
create policy "Club members can update drafts"
  on public.email_drafts for update to authenticated
  using (
    (select public.is_club_member(club_id))
    and exists (
      select 1
      from public.email_messages e
      where e.id = email_drafts.email_id
        and e.club_id = email_drafts.club_id
        and (not e.is_restricted or (select public.is_club_admin(e.club_id)))
    )
  )
  with check (
    (select public.is_club_member(club_id))
    and (approved_by is null or approved_by = (select auth.uid()))
    and exists (
      select 1
      from public.email_messages e
      where e.id = email_drafts.email_id
        and e.club_id = email_drafts.club_id
        and (not e.is_restricted or (select public.is_club_admin(e.club_id)))
    )
  );

create policy "Club admins can view audit events"
  on public.audit_events for select to authenticated
  using ((select public.is_club_admin(club_id)));
create policy "Club members can add audit events"
  on public.audit_events for insert to authenticated
  with check (
    (select public.is_club_member(club_id))
    and actor_id = (select auth.uid())
  );

grant select on public.clubs, public.memberships to authenticated;
grant select, insert, update, delete on public.mailboxes to authenticated;
grant select, insert, update on public.email_messages to authenticated;
grant select, insert, update on public.email_drafts to authenticated;
grant select, insert on public.audit_events to authenticated;
grant usage, select on sequence public.audit_events_id_seq to authenticated;
