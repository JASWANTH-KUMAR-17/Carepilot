alter table public.organizations
  add column if not exists is_demo boolean not null default false;

insert into public.organizations (name, slug, status, is_demo)
values (
  'AsterCare Multispeciality Hospital',
  'astercare-demo',
  'approved',
  true
)
on conflict (slug) do update
  set name = excluded.name,
      status = excluded.status,
      is_demo = true,
      updated_at = now();

insert into public.organization_settings (
  organization_id,
  timezone,
  locale,
  allow_patient_self_registration
)
select id, 'Asia/Kolkata', 'en-IN', true
from public.organizations
where slug = 'astercare-demo'
on conflict (organization_id) do update
  set timezone = excluded.timezone,
      locale = excluded.locale,
      allow_patient_self_registration = excluded.allow_patient_self_registration,
      updated_at = now();

insert into public.hospital_branches (organization_id, name, code, address, is_active)
select id, 'Central Campus', 'AST-CENTRAL', '14, Wellness Avenue, Bengaluru, Karnataka', true
from public.organizations where slug = 'astercare-demo'
on conflict (organization_id, name) do update
  set code = excluded.code,
      address = excluded.address,
      is_active = true,
      updated_at = now();

insert into public.hospital_branches (organization_id, name, code, address, is_active)
select id, 'North Clinic', 'AST-NORTH', '88, Lake Road, Bengaluru, Karnataka', true
from public.organizations where slug = 'astercare-demo'
on conflict (organization_id, name) do update
  set code = excluded.code,
      address = excluded.address,
      is_active = true,
      updated_at = now();

insert into public.departments (organization_id, branch_id, name, code, description, is_active)
select organization.id, branch.id, department.name, department.code, department.description, true
from public.organizations organization
cross join lateral (
  values
    ('Cardiology', 'CARD', 'Heart and cardiovascular care'),
    ('Neurology', 'NEUR', 'Neurological diagnosis and care'),
    ('Orthopaedics', 'ORTH', 'Bone, joint and movement care'),
    ('General Medicine', 'GMED', 'General outpatient and internal medicine'),
    ('Emergency', 'EMRG', 'Emergency and trauma care'),
    ('Pediatrics', 'PEDS', 'Child and adolescent care'),
    ('Radiology', 'RAD', 'Imaging and diagnostic services')
) as department(name, code, description)
join public.hospital_branches branch
  on branch.organization_id = organization.id
 and branch.name = 'Central Campus'
where organization.slug = 'astercare-demo'
on conflict (organization_id, branch_id, name) do update
  set code = excluded.code,
      description = excluded.description,
      is_active = true,
      updated_at = now();
