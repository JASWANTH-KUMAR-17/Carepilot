create table if not exists public.patient_duplicate_flags (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete cascade,
  duplicate_patient_id uuid not null references public.patients(id) on delete cascade,
  match_reason text not null,
  status text not null default 'open' check (status in ('open','confirmed_duplicate','resolved')),
  resolved_by uuid references public.profiles(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (organization_id, patient_id, duplicate_patient_id)
);

alter table public.patient_duplicate_flags enable row level security;

create policy "Clinical staff can view duplicate flags"
  on public.patient_duplicate_flags for select
  using (public.has_organization_role(organization_id, array[
    'hospital_owner'::public.carepilot_member_role,
    'admin'::public.carepilot_member_role,
    'doctor'::public.carepilot_member_role,
    'nurse'::public.carepilot_member_role,
    'receptionist'::public.carepilot_member_role
  ]));

create policy "Clinical staff can manage duplicate flags"
  on public.patient_duplicate_flags for all
  using (public.has_organization_role(organization_id, array[
    'hospital_owner'::public.carepilot_member_role,
    'admin'::public.carepilot_member_role,
    'doctor'::public.carepilot_member_role,
    'nurse'::public.carepilot_member_role,
    'receptionist'::public.carepilot_member_role
  ]))
  with check (public.has_organization_role(organization_id, array[
    'hospital_owner'::public.carepilot_member_role,
    'admin'::public.carepilot_member_role,
    'doctor'::public.carepilot_member_role,
    'nurse'::public.carepilot_member_role,
    'receptionist'::public.carepilot_member_role
  ]));

revoke all on public.patient_duplicate_flags from anon, authenticated;
grant select, insert, update, delete on public.patient_duplicate_flags to authenticated;

create or replace function public.find_duplicate_patients(
  p_organization_id uuid,
  p_full_name text,
  p_phone text,
  p_email text default null
)
returns table(id uuid, patient_code text, full_name text, phone text, email text, match_reason text)
language sql
stable
security definer
set search_path = public
as $$
  select
    patient.id,
    patient.patient_code,
    patient.full_name,
    patient.phone,
    patient.email,
    case
      when p_email is not null and lower(coalesce(patient.email, '')) = lower(p_email)
        then 'email'
      when patient.phone = p_phone
        then 'phone'
      when lower(btrim(patient.full_name)) = lower(btrim(p_full_name))
        and patient.date_of_birth is not null
        then 'name'
      else 'name'
    end as match_reason
  from public.patients patient
  where patient.organization_id = p_organization_id
    and patient.archived_at is null
    and (
      (p_email is not null and lower(coalesce(patient.email, '')) = lower(p_email))
      or patient.phone = p_phone
      or lower(btrim(patient.full_name)) = lower(btrim(p_full_name))
    )
  limit 10;
$$;

revoke all on function public.find_duplicate_patients(uuid, text, text, text) from public;
grant execute on function public.find_duplicate_patients(uuid, text, text, text) to authenticated;
