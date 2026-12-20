create or replace function public.allocate_bed(
  p_bed_id uuid,
  p_patient_id uuid,
  p_reason text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bed public.hospital_beds%rowtype;
  v_patient_org uuid;
  v_allocation_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select *
  into v_bed
  from public.hospital_beds
  where id = p_bed_id
  for update;

  if not found then
    raise exception 'Bed not found';
  end if;

  select organization_id
  into v_patient_org
  from public.patients
  where id = p_patient_id;

  if v_patient_org is null or v_patient_org <> v_bed.organization_id then
    raise exception 'Patient must belong to the same organization';
  end if;

  if v_bed.status <> 'available' then
    raise exception 'Bed is not available';
  end if;

  if not public.has_organization_role(
    v_bed.organization_id,
    array[
      'hospital_owner'::public.carepilot_member_role,
      'admin'::public.carepilot_member_role,
      'nurse'::public.carepilot_member_role,
      'doctor'::public.carepilot_member_role,
      'receptionist'::public.carepilot_member_role
    ]
  ) then
    raise exception 'Bed management access required';
  end if;

  insert into public.bed_allocations (
    organization_id,
    bed_id,
    patient_id,
    admitted_at,
    reason,
    allocated_by
  )
  values (
    v_bed.organization_id,
    p_bed_id,
    p_patient_id,
    now(),
    nullif(trim(p_reason), ''),
    auth.uid()
  )
  returning id into v_allocation_id;

  update public.hospital_beds
  set status = 'occupied',
      updated_at = now()
  where id = p_bed_id;

  return v_allocation_id;
end;
$$;

create or replace function public.discharge_bed(
  p_bed_id uuid,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bed public.hospital_beds%rowtype;
  v_allocation_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select *
  into v_bed
  from public.hospital_beds
  where id = p_bed_id
  for update;

  if not found then
    raise exception 'Bed not found';
  end if;

  if not public.has_organization_role(
    v_bed.organization_id,
    array[
      'hospital_owner'::public.carepilot_member_role,
      'admin'::public.carepilot_member_role,
      'nurse'::public.carepilot_member_role,
      'doctor'::public.carepilot_member_role,
      'receptionist'::public.carepilot_member_role
    ]
  ) then
    raise exception 'Bed management access required';
  end if;

  select id
  into v_allocation_id
  from public.bed_allocations
  where bed_id = p_bed_id
    and discharged_at is null
  order by admitted_at desc
  limit 1
  for update;

  if v_allocation_id is null then
    raise exception 'No active allocation found';
  end if;

  update public.bed_allocations
  set discharged_at = now(),
      reason = coalesce(nullif(trim(p_reason), ''), reason)
  where id = v_allocation_id;

  update public.hospital_beds
  set status = 'available',
      updated_at = now()
  where id = p_bed_id;
end;
$$;

create or replace function public.add_hospital_bed(
  p_organization_id uuid,
  p_ward text,
  p_floor text,
  p_bed_number text,
  p_bed_type text,
  p_status public.carepilot_bed_status
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bed_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if not public.has_organization_role(
    p_organization_id,
    array[
      'hospital_owner'::public.carepilot_member_role,
      'admin'::public.carepilot_member_role
    ]
  ) then
    raise exception 'Hospital administration access required';
  end if;
  if char_length(trim(p_ward)) < 2 then
    raise exception 'Ward is required';
  end if;
  if char_length(trim(p_bed_number)) < 1 then
    raise exception 'Bed number is required';
  end if;

  insert into public.hospital_beds (
    organization_id,
    ward,
    floor,
    bed_number,
    bed_type,
    status
  )
  values (
    p_organization_id,
    trim(p_ward),
    nullif(trim(p_floor), ''),
    trim(p_bed_number),
    coalesce(nullif(trim(p_bed_type), ''), 'General'),
    p_status
  )
  returning id into v_bed_id;

  return v_bed_id;
end;
$$;

revoke all on function public.allocate_bed(uuid, uuid, text) from public;
revoke all on function public.discharge_bed(uuid, text) from public;
revoke all on function public.add_hospital_bed(uuid, text, text, text, text, public.carepilot_bed_status) from public;

grant execute on function public.allocate_bed(uuid, uuid, text) to authenticated;
grant execute on function public.discharge_bed(uuid, text) to authenticated;
grant execute on function public.add_hospital_bed(uuid, text, text, text, text, public.carepilot_bed_status) to authenticated;
