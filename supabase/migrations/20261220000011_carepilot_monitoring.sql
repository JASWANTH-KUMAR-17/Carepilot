do $$
begin
  create type public.carepilot_error_severity as enum (
    'debug',
    'info',
    'warning',
    'error',
    'critical'
  );
exception
  when duplicate_object then null;
end $$;

create table if not exists public.system_error_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  actor_id uuid references public.profiles(id),
  severity public.carepilot_error_severity not null default 'error',
  source text not null check (char_length(trim(source)) between 2 and 100),
  message text not null check (char_length(trim(message)) between 2 and 1000),
  metadata jsonb not null default '{}'::jsonb,
  resolved_at timestamptz,
  resolved_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create index if not exists system_error_events_created_idx
  on public.system_error_events(created_at desc);
create index if not exists system_error_events_unresolved_idx
  on public.system_error_events(resolved_at);

alter table public.system_error_events enable row level security;

create policy "Super admins and organization admins can view error events"
  on public.system_error_events for select
  using (
    public.is_super_admin()
    or (
      organization_id is not null
      and public.has_organization_role(
        organization_id,
        array[
          'hospital_owner'::public.carepilot_member_role,
          'admin'::public.carepilot_member_role
        ]
      )
    )
  );

create policy "Authenticated users can report error events"
  on public.system_error_events for insert
  with check (
    actor_id = auth.uid()
    and (
      organization_id is null
      or public.is_organization_member(organization_id)
    )
  );

create policy "Super admins can resolve error events"
  on public.system_error_events for update
  using (public.is_super_admin())
  with check (public.is_super_admin());

revoke all on table public.system_error_events from anon, authenticated;
grant select, insert, update on table public.system_error_events to authenticated;

create or replace function public.report_system_error(
  p_organization_id uuid,
  p_severity public.carepilot_error_severity,
  p_source text,
  p_message text,
  p_metadata jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_organization_id is not null
    and not public.is_organization_member(p_organization_id) then
    raise exception 'Organization membership required';
  end if;

  insert into public.system_error_events (
    organization_id,
    actor_id,
    severity,
    source,
    message,
    metadata
  )
  values (
    p_organization_id,
    auth.uid(),
    p_severity,
    p_source,
    p_message,
    coalesce(p_metadata, '{}'::jsonb)
  )
  returning id into v_event_id;

  return v_event_id;
end;
$$;

revoke all on function public.report_system_error(uuid, public.carepilot_error_severity, text, text, jsonb) from public;
grant execute on function public.report_system_error(uuid, public.carepilot_error_severity, text, text, jsonb) to authenticated;
