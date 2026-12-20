do $$
begin
  create type public.carepilot_appointment_status as enum (
    'scheduled',
    'confirmed',
    'checked_in',
    'completed',
    'cancelled',
    'no_show'
  );
exception
  when duplicate_object then null;
end $$;

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete restrict,
  provider_id uuid references public.profiles(id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text,
  status public.carepilot_appointment_status not null default 'scheduled',
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create index if not exists appointments_organization_starts_idx
  on public.appointments(organization_id, starts_at);
create index if not exists appointments_patient_idx
  on public.appointments(patient_id);

alter table public.appointments enable row level security;

create policy "Organization staff can view appointments"
  on public.appointments for select
  using (public.is_organization_member(organization_id));

create policy "Authorized staff can create appointments"
  on public.appointments for insert
  with check (
    public.has_organization_role(
      organization_id,
      array[
        'hospital_owner'::public.carepilot_member_role,
        'admin'::public.carepilot_member_role,
        'doctor'::public.carepilot_member_role,
        'nurse'::public.carepilot_member_role,
        'receptionist'::public.carepilot_member_role
      ]
    )
  );

create policy "Authorized staff can update appointments"
  on public.appointments for update
  using (
    public.has_organization_role(
      organization_id,
      array[
        'hospital_owner'::public.carepilot_member_role,
        'admin'::public.carepilot_member_role,
        'doctor'::public.carepilot_member_role,
        'nurse'::public.carepilot_member_role,
        'receptionist'::public.carepilot_member_role
      ]
    )
  )
  with check (
    public.has_organization_role(
      organization_id,
      array[
        'hospital_owner'::public.carepilot_member_role,
        'admin'::public.carepilot_member_role,
        'doctor'::public.carepilot_member_role,
        'nurse'::public.carepilot_member_role,
        'receptionist'::public.carepilot_member_role
      ]
    )
  );

revoke all on table public.appointments from anon, authenticated;
grant select, insert, update on table public.appointments to authenticated;
