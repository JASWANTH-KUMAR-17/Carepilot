do $$
begin
  create type public.carepilot_record_type as enum (
    'consultation',
    'diagnosis',
    'prescription',
    'lab_result',
    'procedure',
    'general_note'
  );
exception
  when duplicate_object then null;
end $$;

create table if not exists public.patient_medical_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete cascade,
  appointment_id uuid references public.appointments(id) on delete set null,
  record_type public.carepilot_record_type not null,
  title text not null check (char_length(trim(title)) between 2 and 200),
  summary text not null check (char_length(trim(summary)) between 2 and 5000),
  clinical_data jsonb not null default '{}'::jsonb,
  recorded_by uuid not null references public.profiles(id),
  recorded_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists patient_medical_records_patient_idx
  on public.patient_medical_records(patient_id, recorded_at desc);
create index if not exists patient_medical_records_org_idx
  on public.patient_medical_records(organization_id);

alter table public.patient_medical_records enable row level security;

create policy "Clinical staff can view medical records"
  on public.patient_medical_records for select
  using (
    public.has_organization_role(
      organization_id,
      array[
        'hospital_owner'::public.carepilot_member_role,
        'admin'::public.carepilot_member_role,
        'doctor'::public.carepilot_member_role,
        'nurse'::public.carepilot_member_role
      ]
    )
  );

create policy "Clinical staff can add medical records"
  on public.patient_medical_records for insert
  with check (
    public.has_organization_role(
      organization_id,
      array[
        'hospital_owner'::public.carepilot_member_role,
        'admin'::public.carepilot_member_role,
        'doctor'::public.carepilot_member_role,
        'nurse'::public.carepilot_member_role
      ]
    )
  );

revoke all on table public.patient_medical_records from anon, authenticated;
grant select, insert on table public.patient_medical_records to authenticated;
