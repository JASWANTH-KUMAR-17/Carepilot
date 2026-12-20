create extension if not exists btree_gist;

alter table public.appointments
  add constraint appointments_valid_time_range
  check (ends_at > starts_at);

alter table public.appointments
  drop constraint if exists appointments_no_overlap;

alter table public.appointments
  add constraint appointments_no_overlap
  exclude using gist (
    organization_id with =,
    provider_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  )
  where (provider_id is not null and status not in ('cancelled', 'no_show', 'completed'));

create or replace function public.bootstrap_super_admin()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_super_admin_count integer;
  v_organization_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select count(*)
  into v_super_admin_count
  from public.organization_memberships
  where role = 'super_admin'
    and status = 'active';

  if v_super_admin_count > 0 then
    raise exception 'A super administrator already exists';
  end if;

  select organization_id
  into v_organization_id
  from public.organization_memberships
  where user_id = auth.uid()
    and role = 'hospital_owner'
    and status = 'active'
  order by created_at
  limit 1;

  if v_organization_id is null then
    raise exception 'Create and own an organization before bootstrapping super administrator access';
  end if;

  insert into public.organization_memberships (
    organization_id,
    user_id,
    role,
    status
  )
  values (
    v_organization_id,
    auth.uid(),
    'super_admin',
    'active'
  )
  on conflict (organization_id, user_id) do update
    set role = 'super_admin',
        status = 'active',
        updated_at = now();
end;
$$;

revoke all on function public.bootstrap_super_admin() from public;
grant execute on function public.bootstrap_super_admin() to authenticated;

create or replace function public.audit_clinical_mutation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_record_id text;
begin
  v_record_id := coalesce(
    to_jsonb(coalesce(new, old))->>'id',
    null
  );

  insert into public.audit_events (
    organization_id,
    actor_id,
    action,
    entity_type,
    entity_id,
    metadata
  )
  values (
    coalesce(to_jsonb(coalesce(new, old))->>'organization_id', '')::uuid,
    auth.uid(),
    case when tg_op = 'DELETE' then 'deleted' else lower(tg_op) end,
    tg_table_name,
    v_record_id,
    jsonb_build_object(
      'operation', tg_op,
      'table', tg_table_name
    )
  );

  return coalesce(new, old);
end;
$$;

drop trigger if exists audit_patient_mutation on public.patients;
create trigger audit_patient_mutation
  after insert or update or delete on public.patients
  for each row execute function public.audit_clinical_mutation();

drop trigger if exists audit_appointment_mutation on public.appointments;
create trigger audit_appointment_mutation
  after insert or update or delete on public.appointments
  for each row execute function public.audit_clinical_mutation();

drop trigger if exists audit_medical_record_mutation on public.patient_medical_records;
create trigger audit_medical_record_mutation
  after insert or update or delete on public.patient_medical_records
  for each row execute function public.audit_clinical_mutation();
