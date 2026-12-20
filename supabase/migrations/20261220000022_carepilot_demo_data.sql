alter table public.patients
  alter column created_by drop not null;

do $$
declare
  v_org_id uuid;
  v_branch_id uuid;
  v_department_id uuid;
begin
  select id into v_org_id
  from public.organizations
  where slug = 'astercare-demo';

  select id into v_branch_id
  from public.hospital_branches
  where organization_id = v_org_id and name = 'Central Campus';

  select id into v_department_id
  from public.departments
  where organization_id = v_org_id and name = 'General Medicine';

  if v_org_id is null then
    raise exception 'Demo organization not found';
  end if;

  insert into public.patients (
    organization_id,
    full_name,
    email,
    phone,
    date_of_birth,
    sex,
    status,
    created_by
  )
  select
    v_org_id,
    demo.full_name,
    demo.email,
    demo.phone,
    demo.date_of_birth,
    demo.sex,
    'active',
    null
  from (
    values
      ('Ananya Rao', 'ananya.rao.demo@example.com', '+91 90000 10001', date '1988-06-14', 'female'),
      ('Vikram Sharma', 'vikram.sharma.demo@example.com', '+91 90000 10002', date '1976-09-22', 'male'),
      ('Meera Nair', 'meera.nair.demo@example.com', '+91 90000 10003', date '1993-02-08', 'female'),
      ('Arjun Patel', 'arjun.patel.demo@example.com', '+91 90000 10004', date '1969-11-30', 'male'),
      ('Diya Kapoor', 'diya.kapoor.demo@example.com', '+91 90000 10005', date '2018-04-17', 'female'),
      ('Rahul Verma', 'rahul.verma.demo@example.com', '+91 90000 10006', date '1985-08-03', 'male')
  ) as demo(full_name, email, phone, date_of_birth, sex)
  on conflict (organization_id, email) do update
    set full_name = excluded.full_name,
        phone = excluded.phone,
        date_of_birth = excluded.date_of_birth,
        sex = excluded.sex,
        updated_at = now();
end $$;
