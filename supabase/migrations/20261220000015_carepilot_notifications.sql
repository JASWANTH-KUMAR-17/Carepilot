create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  type text not null default 'general',
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_unread_idx
  on public.notifications(user_id, read_at, created_at desc);

alter table public.notifications enable row level security;

create policy "Users can view their own notifications"
  on public.notifications for select
  using (
    user_id = auth.uid()
    and public.is_organization_member(organization_id)
  );

create policy "Users can update their own notifications"
  on public.notifications for update
  using (
    user_id = auth.uid()
    and public.is_organization_member(organization_id)
  )
  with check (
    user_id = auth.uid()
    and public.is_organization_member(organization_id)
  );

create policy "Organization staff can create notifications"
  on public.notifications for insert
  with check (
    public.is_organization_member(organization_id)
  );

revoke all on table public.notifications from anon, authenticated;
grant select, insert, update on table public.notifications to authenticated;
