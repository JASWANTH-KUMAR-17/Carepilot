do $$
declare
  v_org_id uuid;
  v_bed_a uuid;
  v_bed_b uuid;
  v_patient_a uuid;
  v_patient_b uuid;
begin
  select id into v_org_id
  from public.organizations
  where slug = 'astercare-demo';

  select id into v_patient_a
  from public.patients
  where organization_id = v_org_id and email = 'ananya.rao.demo@example.com';

  select id into v_patient_b
  from public.patients
  where organization_id = v_org_id and email = 'arjun.patel.demo@example.com';

  select id into v_bed_a
  from public.hospital_beds
  where organization_id = v_org_id and bed_number = 'A-101';

  select id into v_bed_b
  from public.hospital_beds
  where organization_id = v_org_id and bed_number = 'MAT-02';

  alter table public.appointments
    alter column created_by drop not null;

  insert into public.appointments (
    organization_id, patient_id, starts_at, ends_at, reason, status, created_by
  )
  select v_org_id, v_patient_a,
         date_trunc('day', now()) + time '09:30',
         date_trunc('day', now()) + time '10:00',
         'Cardiology follow-up consultation', 'confirmed', null
  where v_patient_a is not null
  on conflict do nothing;

  insert into public.appointments (
    organization_id, patient_id, starts_at, ends_at, reason, status, created_by
  )
  select v_org_id, v_patient_b,
         date_trunc('day', now()) + time '11:30',
         date_trunc('day', now()) + time '12:00',
         'General medicine review', 'scheduled', null
  where v_patient_b is not null
  on conflict do nothing;

  if v_bed_a is not null and v_patient_a is not null then
    insert into public.bed_allocations (
      organization_id, bed_id, patient_id, admitted_at, reason
    )
    values (
      v_org_id, v_bed_a, v_patient_a,
      now() - interval '2 days',
      'Observation and cardiac monitoring'
    )
    on conflict do nothing;
  end if;

  if v_bed_b is not null and v_patient_b is not null then
    insert into public.bed_allocations (
      organization_id, bed_id, patient_id, admitted_at, reason
    )
    values (
      v_org_id, v_bed_b, v_patient_b,
      now() - interval '1 day',
      'Post-operative recovery'
    )
    on conflict do nothing;
  end if;
end $$;
