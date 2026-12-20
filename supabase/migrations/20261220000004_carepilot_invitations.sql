do $$
begin
  create type public.carepilot_invitation_status as enum (
    'pending',
    'accepted',
    'revoked',
    'expired'
  );
exception
  when duplicate_object then null;
end $$;

create table if not exists public.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text not null check (email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  role public.carepilot_member_role not null,
  status public.carepilot_invitation_status not null default 'pending',
  token text not null unique default (
    replace(gen_random_uuid()::text, '-', '') ||
    replace(gen_random_uuid()::text, '-', '')
  ),
  expires_at timestamptz not null default (now() + interval '7 days'),
  invited_by uuid not null references public.profiles(id),
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.organization_invitations enable row level security;

create policy "Organization administrators can view invitations"
  on public.organization_invitations for select
  using (
    public.has_organization_role(
      organization_id,
      array[
        'hospital_owner'::public.carepilot_member_role,
        'admin'::public.carepilot_member_role
      ]
    )
  );

create policy "Organization administrators can manage invitations"
  on public.organization_invitations for all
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

create or replace function public.invite_organization_member(
  p_organization_id uuid,
  p_email text,
  p_role public.carepilot_member_role
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invitation_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if not public.has_organization_role(
    p_organization_id,
    array[
      'hospital_owner'::public.carepilot_member_role,
      'admin'::public.carepilot_member_role
    ]
  ) then
    raise exception 'Organization administrator access required';
  end if;

  if p_role in ('super_admin', 'hospital_owner') then
    raise exception 'Privileged role cannot be assigned by this invitation';
  end if;

  insert into public.organization_invitations (
    organization_id,
    email,
    role,
    invited_by
  )
  values (
    p_organization_id,
    lower(trim(p_email)),
    p_role,
    auth.uid()
  )
  returning id into v_invitation_id;

  return v_invitation_id;
end;
$$;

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
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select *
  into v_invitation
  from public.organization_invitations
  where token = p_token
    and status = 'pending'
    and expires_at > now();

  if not found then
    raise exception 'Invitation is invalid or expired';
  end if;

  if lower(coalesce((select email from public.profiles where id = auth.uid()), ''))
    <> v_invitation.email then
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

revoke all on table public.organization_invitations from anon, authenticated;
grant select, insert, update, delete on table public.organization_invitations to authenticated;

revoke all on function public.invite_organization_member(uuid, text, public.carepilot_member_role) from public;
revoke all on function public.accept_organization_invitation(text) from public;
grant execute on function public.invite_organization_member(uuid, text, public.carepilot_member_role) to authenticated;
grant execute on function public.accept_organization_invitation(text) to authenticated;
