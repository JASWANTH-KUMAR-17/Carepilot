create table if not exists public.patient_record_corrections (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete cascade,
  field_name text not null,
  previous_value jsonb,
  corrected_value jsonb,
  reason text not null,
  corrected_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists public.patient_export_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete cascade,
  exported_by uuid not null references public.profiles(id),
  export_format text not null check (export_format in ('json','csv','pdf')),
  reason text not null,
  created_at timestamptz not null default now()
);

alter table public.patient_record_corrections enable row level security;
alter table public.patient_export_logs enable row level security;

create policy "Clinical administrators can manage correction logs"
  on public.patient_record_corrections for all
  using (public.has_organization_role(organization_id, array[
    'hospital_owner'::public.carepilot_member_role,
    'admin'::public.carepilot_member_role,
    'doctor'::public.carepilot_member_role
  ]))
  with check (public.has_organization_role(organization_id, array[
    'hospital_owner'::public.carepilot_member_role,
    'admin'::public.carepilot_member_role,
    'doctor'::public.carepilot_member_role
  ]));

create policy "Authorized staff can manage export logs"
  on public.patient_export_logs for all
  using (public.has_organization_role(organization_id, array[
    'hospital_owner'::public.carepilot_member_role,
    'admin'::public.carepilot_member_role,
    'doctor'::public.carepilot_member_role
  ]))
  with check (public.has_organization_role(organization_id, array[
    'hospital_owner'::public.carepilot_member_role,
    'admin'::public.carepilot_member_role,
    'doctor'::public.carepilot_member_role
  ]));

revoke all on public.patient_record_corrections, public.patient_export_logs
  from anon, authenticated;
grant select, insert, update on public.patient_record_corrections, public.patient_export_logs
  to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'patient-documents',
  'patient-documents',
  false,
  10485760,
  array['application/pdf','image/jpeg','image/png','image/webp']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "Organization clinical staff can read patient documents"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'patient-documents'
    and exists (
      select 1
      from public.patient_documents document
      where document.storage_path = name
        and public.is_organization_member(document.organization_id)
    )
  );

create policy "Organization clinical staff can upload patient documents"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'patient-documents'
    and (storage.foldername(name))[1] = 'patients'
    and exists (
      select 1
      from public.organization_memberships membership
      where membership.organization_id::text = (storage.foldername(name))[2]
        and membership.user_id = auth.uid()
        and membership.status = 'active'
    )
  );
