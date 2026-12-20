do $$
begin
  create type public.carepilot_inventory_status as enum ('available','low_stock','out_of_stock','near_expiry','expired');
exception when duplicate_object then null;
end $$;

create table if not exists public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  branch_id uuid references public.hospital_branches(id) on delete cascade,
  name text not null,
  category text not null,
  description text,
  quantity integer not null default 0 check (quantity >= 0),
  unit text not null default 'unit',
  minimum_threshold integer not null default 0 check (minimum_threshold >= 0),
  expiry_date date,
  supplier_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.inventory_transactions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  item_id uuid not null references public.inventory_items(id) on delete cascade,
  transaction_type text not null check (transaction_type in ('received','issued','adjusted','returned','expired')),
  quantity_change integer not null,
  reference text,
  notes text,
  performed_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

do $$
begin
  create type public.carepilot_bed_status as enum ('available','occupied','reserved','under_maintenance');
exception when duplicate_object then null;
end $$;

create table if not exists public.hospital_beds (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  branch_id uuid references public.hospital_branches(id) on delete cascade,
  department_id uuid references public.departments(id) on delete set null,
  ward text not null,
  floor text,
  bed_number text not null,
  bed_type text not null default 'General',
  status public.carepilot_bed_status not null default 'available',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, branch_id, ward, bed_number)
);

create table if not exists public.bed_allocations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  bed_id uuid not null references public.hospital_beds(id) on delete restrict,
  patient_id uuid not null references public.patients(id) on delete restrict,
  admitted_at timestamptz not null default now(),
  discharged_at timestamptz,
  reason text,
  allocated_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  check (discharged_at is null or discharged_at >= admitted_at)
);

create unique index if not exists one_active_bed_allocation_idx
  on public.bed_allocations(bed_id)
  where discharged_at is null;

alter table public.inventory_items enable row level security;
alter table public.inventory_transactions enable row level security;
alter table public.hospital_beds enable row level security;
alter table public.bed_allocations enable row level security;

create policy "Members view inventory" on public.inventory_items for select using (public.is_organization_member(organization_id));
create policy "Authorized staff manage inventory" on public.inventory_items for all
  using (public.has_organization_role(organization_id, array['hospital_owner'::public.carepilot_member_role,'admin'::public.carepilot_member_role]))
  with check (public.has_organization_role(organization_id, array['hospital_owner'::public.carepilot_member_role,'admin'::public.carepilot_member_role]));

create policy "Members view inventory transactions" on public.inventory_transactions for select using (public.is_organization_member(organization_id));
create policy "Authorized staff create inventory transactions" on public.inventory_transactions for insert
  with check (public.has_organization_role(organization_id, array['hospital_owner'::public.carepilot_member_role,'admin'::public.carepilot_member_role]));

create policy "Members view beds" on public.hospital_beds for select using (public.is_organization_member(organization_id));
create policy "Clinical staff manage beds" on public.hospital_beds for all
  using (public.has_organization_role(organization_id, array['hospital_owner'::public.carepilot_member_role,'admin'::public.carepilot_member_role,'nurse'::public.carepilot_member_role,'doctor'::public.carepilot_member_role,'receptionist'::public.carepilot_member_role]))
  with check (public.has_organization_role(organization_id, array['hospital_owner'::public.carepilot_member_role,'admin'::public.carepilot_member_role,'nurse'::public.carepilot_member_role,'doctor'::public.carepilot_member_role,'receptionist'::public.carepilot_member_role]));

create policy "Clinical staff view bed allocations" on public.bed_allocations for select using (public.is_organization_member(organization_id));
create policy "Clinical staff manage bed allocations" on public.bed_allocations for all
  using (public.has_organization_role(organization_id, array['hospital_owner'::public.carepilot_member_role,'admin'::public.carepilot_member_role,'nurse'::public.carepilot_member_role,'doctor'::public.carepilot_member_role,'receptionist'::public.carepilot_member_role]))
  with check (public.has_organization_role(organization_id, array['hospital_owner'::public.carepilot_member_role,'admin'::public.carepilot_member_role,'nurse'::public.carepilot_member_role,'doctor'::public.carepilot_member_role,'receptionist'::public.carepilot_member_role]));

revoke all on public.inventory_items, public.inventory_transactions, public.hospital_beds, public.bed_allocations from anon, authenticated;
grant select, insert, update, delete on public.inventory_items, public.inventory_transactions, public.hospital_beds, public.bed_allocations to authenticated;
