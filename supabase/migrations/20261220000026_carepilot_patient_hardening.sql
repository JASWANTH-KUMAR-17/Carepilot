alter table public.patients
  add column if not exists patient_code text,
  add column if not exists address text,
  add column if not exists emergency_contact_name text,
  add column if not exists emergency_contact_phone text,
  add column if not exists blood_group text,
  add column if not exists allergies text,
  add column if not exists existing_conditions text,
  add column if not exists current_medications text,
  add column if not exists archived_at timestamptz;

create unique index if not exists patients_org_code_unique
  on public.patients(organization_id, patient_code)
  where patient_code is not null;

create table if not exists public.patient_consents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete cascade,
  consent_type text not null,
  consent_version text not null default '1.0',
  accepted_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz,
  recorded_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists public.patient_documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete cascade,
  title text not null,
  document_type text not null,
  storage_path text not null,
  mime_type text,
  file_size bigint,
  uploaded_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

alter table public.patient_consents enable row level security;
alter table public.patient_documents enable row level security;

create policy "Clinical staff can view consents"
  on public.patient_consents for select
  using (public.has_organization_role(organization_id, array[
    'hospital_owner'::public.carepilot_member_role,
    'admin'::public.carepilot_member_role,
    'doctor'::public.carepilot_member_role,
    'nurse'::public.carepilot_member_role,
    'receptionist'::public.carepilot_member_role
  ]));

create policy "Authorized staff can manage consents"
  on public.patient_consents for all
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

create policy "Clinical staff can view documents"
  on public.patient_documents for select
  using (public.has_organization_role(organization_id, array[
    'hospital_owner'::public.carepilot_member_role,
    'admin'::public.carepilot_member_role,
    'doctor'::public.carepilot_member_role,
    'nurse'::public.carepilot_member_role
  ]));

create policy "Clinical staff can manage documents"
  on public.patient_documents for all
  using (public.has_organization_role(organization_id, array[
    'hospital_owner'::public.carepilot_member_role,
    'admin'::public.carepilot_member_role,
    'doctor'::public.carepilot_member_role,
    'nurse'::public.carepilot_member_role
  ]))
  with check (public.has_organization_role(organization_id, array[
    'hospital_owner'::public.carepilot_member_role,
    'admin'::public.carepilot_member_role,
    'doctor'::public.carepilot_member_role,
    'nurse'::public.carepilot_member_role
  ]));

revoke all on public.patient_consents, public.patient_documents
  from anon, authenticated;
grant select, insert, update, delete
  on public.patient_consents, public.patient_documents
  to authenticated;

create or replace function public.generate_patient_code(p_organization_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_next integer;
begin
  select count(*) + 1
  into v_next
  from public.patients
  where organization_id = p_organization_id;

  return 'CP' || lpad(v_next::text, 6, '0');
end;
$$;

revoke all on function public.generate_patient_code(uuid) from public;
grant execute on function public.generate_patient_code(uuid) to authenticated;
