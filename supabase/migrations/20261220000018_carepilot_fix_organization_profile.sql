create or replace function public.create_organization(
  p_name text,
  p_slug text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_organization_id uuid;
  v_auth_email text;
  v_full_name text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if char_length(trim(p_name)) not between 2 and 200 then
    raise exception 'Organization name must contain 2 to 200 characters';
  end if;

  if p_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' then
    raise exception 'Slug must contain lowercase letters, numbers, and hyphens';
  end if;

  select
    lower(coalesce(email, '')),
    coalesce(raw_user_meta_data ->> 'full_name', '')
  into v_auth_email, v_full_name
  from auth.users
  where id = auth.uid();

  if char_length(trim(v_full_name)) < 2 then
    v_full_name := split_part(v_auth_email, '@', 1);
  end if;

  if char_length(trim(v_full_name)) < 2 then
    v_full_name := 'CarePilot User';
  end if;

  insert into public.profiles (id, email, full_name)
  values (auth.uid(), v_auth_email, v_full_name)
  on conflict (id) do update
    set email = excluded.email,
        full_name = case
          when public.profiles.full_name is null
            or btrim(public.profiles.full_name) = ''
          then excluded.full_name
          else public.profiles.full_name
        end,
        updated_at = now();

  insert into public.organizations (name, slug)
  values (trim(p_name), lower(trim(p_slug)))
  returning id into v_organization_id;

  insert into public.organization_memberships (
    organization_id,
    user_id,
    role,
    status
  )
  values (
    v_organization_id,
    auth.uid(),
    'hospital_owner',
    'active'
  );

  insert into public.organization_settings (
    organization_id,
    timezone,
    locale
  )
  values (
    v_organization_id,
    'Asia/Kolkata',
    'en-IN'
  );

  return v_organization_id;
exception
  when unique_violation then
    raise exception 'An organization with that workspace name already exists';
end;
$$;

revoke all on function public.create_organization(text, text) from public;
grant execute on function public.create_organization(text, text) to authenticated;
