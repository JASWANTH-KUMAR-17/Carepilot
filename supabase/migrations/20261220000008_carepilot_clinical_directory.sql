create table if not exists public.staff_profiles (
  id uuid primary key references public.profiles(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  department text,
  specialization text,
  license_number text,
  availability text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id)
);

create index if not exists staff_profiles_organization_idx
  on public.staff_profiles(organization_id);

alter table public.staff_profiles enable row level security;

create policy "Organization members can view staff directory"
  on public.staff_profiles for select
  using (public.is_organization_member(organization_id));

create policy "Staff can update their own clinical profile"
  on public.staff_profiles for update
  using (
    id = auth.uid()
    and public.is_organization_member(organization_id)
  )
  with check (
    id = auth.uid()
    and public.is_organization_member(organization_id)
  );

create policy "Administrators can manage staff directory"
  on public.staff_profiles for all
  using (
    public.has_organization_role(
      organization_id,
      array[
        'hospital_owner'::public.carepilot_member_role,
        'admin'::public.carepilot_member_role
      ]
    )
  )
  with check (
    public.has_organization_role(
      organization_id,
      array[
        'hospital_owner'::public.carepilot_member_role,
        'admin'::public.carepilot_member_role
      ]
    )
  );

revoke all on table public.staff_profiles from anon, authenticated;
grant select, insert, update on table public.staff_profiles to authenticated;
