create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  actor_id uuid references public.profiles(id),
  action text not null check (char_length(trim(action)) between 2 and 100),
  entity_type text not null check (char_length(trim(entity_type)) between 2 and 100),
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  ip_address inet,
  user_agent text,
  created_at timestamptz not null default now()
);

create index if not exists audit_events_org_created_idx
  on public.audit_events(organization_id, created_at desc);

alter table public.audit_events enable row level security;

create policy "Administrators can view audit events"
  on public.audit_events for select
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

create policy "Authenticated users can create audit events"
  on public.audit_events for insert
  with check (
    actor_id = auth.uid()
    and (
      organization_id is null
      or public.is_organization_member(organization_id)
    )
  );

revoke all on table public.audit_events from anon, authenticated;
grant select, insert on table public.audit_events to authenticated;

create or replace function public.record_audit_event(
  p_organization_id uuid,
  p_action text,
  p_entity_type text,
  p_entity_id text default null,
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

  insert into public.audit_events (
    organization_id,
    actor_id,
    action,
    entity_type,
    entity_id,
    metadata
  )
  values (
    p_organization_id,
    auth.uid(),
    p_action,
    p_entity_type,
    p_entity_id,
    coalesce(p_metadata, '{}'::jsonb)
  )
  returning id into v_event_id;

  return v_event_id;
end;
$$;

revoke all on function public.record_audit_event(uuid, text, text, text, jsonb) from public;
grant execute on function public.record_audit_event(uuid, text, text, text, jsonb) to authenticated;
