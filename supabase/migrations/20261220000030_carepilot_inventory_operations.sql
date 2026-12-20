create or replace function public.add_inventory_item(
  p_organization_id uuid,
  p_name text,
  p_category text,
  p_description text,
  p_quantity integer,
  p_unit text,
  p_minimum_threshold integer,
  p_expiry_date date,
  p_supplier_name text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not public.has_organization_role(p_organization_id, array[
    'hospital_owner'::public.carepilot_member_role,
    'admin'::public.carepilot_member_role
  ]) then raise exception 'Inventory administration access required'; end if;
  if char_length(trim(p_name)) < 2 then raise exception 'Item name is required'; end if;
  if char_length(trim(p_category)) < 2 then raise exception 'Category is required'; end if;
  if p_quantity < 0 then raise exception 'Quantity cannot be negative'; end if;
  if p_minimum_threshold < 0 then raise exception 'Minimum threshold cannot be negative'; end if;

  insert into public.inventory_items (
    organization_id, name, category, description, quantity, unit,
    minimum_threshold, expiry_date, supplier_name
  )
  values (
    p_organization_id, trim(p_name), trim(p_category), nullif(trim(p_description), ''),
    p_quantity, coalesce(nullif(trim(p_unit), ''), 'unit'), p_minimum_threshold,
    p_expiry_date, nullif(trim(p_supplier_name), '')
  )
  returning id into v_item_id;

  insert into public.inventory_transactions (
    organization_id, item_id, transaction_type, quantity_change,
    reference, notes, performed_by
  )
  values (
    p_organization_id, v_item_id, 'received',
    p_quantity, 'OPENING-STOCK',
    'Initial stock recorded', auth.uid()
  );

  return v_item_id;
end;
$$;

create or replace function public.apply_inventory_transaction(
  p_item_id uuid,
  p_transaction_type text,
  p_quantity_change integer,
  p_reference text,
  p_notes text
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item public.inventory_items%rowtype;
  v_new_quantity integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_quantity_change <= 0 then raise exception 'Quantity must be greater than zero'; end if;
  if p_transaction_type not in ('received','issued','adjusted','returned','expired') then
    raise exception 'Invalid inventory transaction type';
  end if;

  select *
  into v_item
  from public.inventory_items
  where id = p_item_id
  for update;

  if not found then raise exception 'Inventory item not found'; end if;
  if not public.has_organization_role(v_item.organization_id, array[
    'hospital_owner'::public.carepilot_member_role,
    'admin'::public.carepilot_member_role
  ]) then raise exception 'Inventory administration access required'; end if;

  if p_transaction_type in ('issued','expired') then
    v_new_quantity := v_item.quantity - p_quantity_change;
  else
    v_new_quantity := v_item.quantity + p_quantity_change;
  end if;

  if v_new_quantity < 0 then raise exception 'Insufficient stock for this transaction'; end if;

  update public.inventory_items
  set quantity = v_new_quantity,
      updated_at = now()
  where id = p_item_id;

  insert into public.inventory_transactions (
    organization_id, item_id, transaction_type, quantity_change,
    reference, notes, performed_by
  )
  values (
    v_item.organization_id, p_item_id, p_transaction_type,
    case
      when p_transaction_type in ('issued','expired') then -p_quantity_change
      else p_quantity_change
    end,
    nullif(trim(p_reference), ''),
    nullif(trim(p_notes), ''),
    auth.uid()
  );

  return v_new_quantity;
end;
$$;

revoke all on function public.add_inventory_item(uuid, text, text, text, integer, text, integer, date, text) from public;
grant execute on function public.add_inventory_item(uuid, text, text, text, integer, text, integer, date, text) to authenticated;

revoke all on function public.apply_inventory_transaction(uuid, text, integer, text, text) from public;
grant execute on function public.apply_inventory_transaction(uuid, text, integer, text, text) to authenticated;
