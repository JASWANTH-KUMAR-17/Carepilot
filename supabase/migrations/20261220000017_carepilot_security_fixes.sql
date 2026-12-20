create or replace function public.accept_organization_invitation(
  p_token text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invitation public.organization_invitations%rowtype;
  v_auth_email text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select lower(coalesce(email, ''))
  into v_auth_email
  from auth.users
  where id = auth.uid();

  select *
  into v_invitation
  from public.organization_invitations
  where token = p_token
    and status = 'pending'
    and expires_at > now();

  if not found then
    raise exception 'Invitation is invalid or expired';
  end if;

  if v_auth_email = ''
    or v_auth_email <> lower(v_invitation.email) then
    raise exception 'Invitation belongs to another email address';
  end if;

  insert into public.organization_memberships (
    organization_id,
    user_id,
    role,
    status
  )
  values (
    v_invitation.organization_id,
    auth.uid(),
    v_invitation.role,
    'active'
  )
  on conflict (organization_id, user_id) do update
    set role = excluded.role,
        status = 'active',
        updated_at = now();

  update public.organization_invitations
  set status = 'accepted',
      accepted_at = now()
  where id = v_invitation.id;

  return v_invitation.organization_id;
end;
$$;

drop policy if exists "Organization administrators can manage memberships"
  on public.organization_memberships;

create policy "Organization administrators can insert staff memberships"
  on public.organization_memberships for insert
  with check (
    public.has_organization_role(
      organization_id,
      array[
        'hospital_owner'::public.carepilot_member_role,
        'admin'::public.carepilot_member_role
      ]
    )
    and role not in (
      'super_admin'::public.carepilot_member_role,
      'hospital_owner'::public.carepilot_member_role
    )
  );

create policy "Organization administrators can update staff memberships"
  on public.organization_memberships for update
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
    and role not in (
      'super_admin'::public.carepilot_member_role,
      'hospital_owner'::public.carepilot_member_role
    )
  );

create or replace function public.prevent_profile_email_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_auth_email text;
begin
  select lower(coalesce(email, ''))
  into v_auth_email
  from auth.users
  where id = new.id;

  if lower(coalesce(new.email, '')) <> v_auth_email then
    raise exception 'Profile email must match the authenticated account email';
  end if;
  return new;
end;
$$;

drop trigger if exists prevent_profile_email_change on public.profiles;
create trigger prevent_profile_email_change
  before update of email on public.profiles
  for each row execute function public.prevent_profile_email_change();

create or replace function public.validate_appointment_tenant_links()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_patient_org uuid;
  v_provider_org uuid;
begin
  select organization_id
  into v_patient_org
  from public.patients
  where id = new.patient_id;

  if v_patient_org is null or v_patient_org <> new.organization_id then
    raise exception 'Appointment patient must belong to the same organization';
  end if;

  if new.provider_id is not null then
    select organization_id
    into v_provider_org
    from public.organization_memberships
    where user_id = new.provider_id
      and organization_id = new.organization_id
      and status = 'active';

    if v_provider_org is null then
      raise exception 'Appointment provider must belong to the same organization';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists validate_appointment_tenant_links on public.appointments;
create trigger validate_appointment_tenant_links
  before insert or update on public.appointments
  for each row execute function public.validate_appointment_tenant_links();

create or replace function public.validate_medical_record_tenant_link()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_patient_org uuid;
  v_appointment_org uuid;
begin
  select organization_id
  into v_patient_org
  from public.patients
  where id = new.patient_id;

  if v_patient_org is null or v_patient_org <> new.organization_id then
    raise exception 'Medical record patient must belong to the same organization';
  end if;

  if new.appointment_id is not null then
    select organization_id
    into v_appointment_org
    from public.appointments
    where id = new.appointment_id;

    if v_appointment_org is null or v_appointment_org <> new.organization_id then
      raise exception 'Medical record appointment must belong to the same organization';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists validate_medical_record_tenant_link on public.patient_medical_records;
create trigger validate_medical_record_tenant_link
  before insert or update on public.patient_medical_records
  for each row execute function public.validate_medical_record_tenant_link();
