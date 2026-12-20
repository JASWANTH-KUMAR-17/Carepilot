create or replace function public.remove_hospital(
  p_organization_id uuid,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_super_admin() then
    raise exception 'Super administrator access required';
  end if;
  if char_length(trim(coalesce(p_reason, ''))) < 5 then
    raise exception 'Removal reason is required';
  end if;

  update public.organizations
  set status = 'archived',
      updated_at = now()
  where id = p_organization_id;

  update public.organization_memberships
  set status = 'inactive',
      updated_at = now()
  where organization_id = p_organization_id;

  insert into public.audit_events (
    organization_id,
    actor_id,
    action,
    entity_type,
    entity_id,
    metadata
  )
  values (
    p_organization_id,
    auth.uid(),
    'hospital_removed',
    'organization',
    p_organization_id::text,
    jsonb_build_object('reason', trim(p_reason))
  );
end;
$$;

revoke all on function public.remove_hospital(uuid, text) from public;
grant execute on function public.remove_hospital(uuid, text) to authenticated;

create policy "Super admins can manage all patient records"
  on public.patients for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "Super admins can manage all appointments"
  on public.appointments for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "Super admins can manage all medical records"
  on public.patient_medical_records for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "Super admins can manage all inventory"
  on public.inventory_items for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "Super admins can manage all inventory transactions"
  on public.inventory_transactions for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "Super admins can manage all hospital beds"
  on public.hospital_beds for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "Super admins can manage all bed allocations"
  on public.bed_allocations for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "Super admins can view and manage all documents"
  on public.patient_documents for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "Super admins can view and manage all consents"
  on public.patient_consents for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "Super admins can manage all organization memberships"
  on public.organization_memberships for all
  using (public.is_super_admin())
  with check (public.is_super_admin());
