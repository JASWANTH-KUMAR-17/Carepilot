do $$
begin
  alter type public.carepilot_appointment_status add value if not exists 'rescheduled';
end $$;

create table if not exists public.appointment_status_history (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  previous_status public.carepilot_appointment_status,
  new_status public.carepilot_appointment_status not null,
  reason text,
  changed_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

alter table public.appointment_status_history enable row level security;

create policy "Organization staff can view appointment history"
  on public.appointment_status_history for select
  using (public.is_organization_member(organization_id));

create policy "Authorized staff can create appointment history"
  on public.appointment_status_history for insert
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
    and changed_by = auth.uid()
  );

revoke all on table public.appointment_status_history from anon, authenticated;
grant select, insert on table public.appointment_status_history to authenticated;

create or replace function public.record_appointment_status_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status is distinct from old.status then
    insert into public.appointment_status_history (
      organization_id,
      appointment_id,
      previous_status,
      new_status,
      changed_by
    )
    values (
      new.organization_id,
      new.id,
      old.status,
      new.status,
      auth.uid()
    );
  end if;
  return new;
end;
$$;

drop trigger if exists appointment_status_history_trigger on public.appointments;
create trigger appointment_status_history_trigger
  after update of status on public.appointments
  for each row execute function public.record_appointment_status_change();

create or replace function public.reschedule_appointment(
  p_appointment_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_appointment public.appointments%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select *
  into v_appointment
  from public.appointments
  where id = p_appointment_id;

  if not found then
    raise exception 'Appointment not found';
  end if;

  if not public.has_organization_role(
    v_appointment.organization_id,
    array[
      'hospital_owner'::public.carepilot_member_role,
      'admin'::public.carepilot_member_role,
      'doctor'::public.carepilot_member_role,
      'nurse'::public.carepilot_member_role,
      'receptionist'::public.carepilot_member_role
    ]
  ) then
    raise exception 'Appointment management access required';
  end if;

  if p_ends_at <= p_starts_at then
    raise exception 'Appointment end time must be after start time';
  end if;

  update public.appointments
  set starts_at = p_starts_at,
      ends_at = p_ends_at,
      status = 'rescheduled',
      reason = coalesce(p_reason, reason),
      updated_at = now()
  where id = p_appointment_id;

end;
$$;

revoke all on function public.reschedule_appointment(uuid, timestamptz, timestamptz, text) from public;
grant execute on function public.reschedule_appointment(uuid, timestamptz, timestamptz, text) to authenticated;

create or replace function public.cancel_appointment(
  p_appointment_id uuid,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_appointment public.appointments%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if char_length(trim(coalesce(p_reason, ''))) < 2 then
    raise exception 'Cancellation reason is required';
  end if;

  select *
  into v_appointment
  from public.appointments
  where id = p_appointment_id;

  if not found then
    raise exception 'Appointment not found';
  end if;
  if not public.has_organization_role(
    v_appointment.organization_id,
    array[
      'hospital_owner'::public.carepilot_member_role,
      'admin'::public.carepilot_member_role,
      'doctor'::public.carepilot_member_role,
      'nurse'::public.carepilot_member_role,
      'receptionist'::public.carepilot_member_role
    ]
  ) then
    raise exception 'Appointment management access required';
  end if;

  update public.appointments
  set status = 'cancelled',
      reason = coalesce(p_reason, reason),
      updated_at = now()
  where id = p_appointment_id;

  update public.appointment_status_history
  set reason = p_reason
  where id = (
    select id
    from public.appointment_status_history
    where appointment_id = p_appointment_id
      and new_status = 'cancelled'
    order by created_at desc
    limit 1
  );
end;
$$;

revoke all on function public.cancel_appointment(uuid, text) from public;
grant execute on function public.cancel_appointment(uuid, text) to authenticated;
