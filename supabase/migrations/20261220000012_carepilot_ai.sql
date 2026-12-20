create table if not exists public.ai_provider_config (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('openai', 'anthropic', 'compatible')),
  model text not null,
  is_enabled boolean not null default false,
  organization_id uuid references public.organizations(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, provider)
);

create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  title text not null default 'New conversation',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) between 1 and 20000),
  created_at timestamptz not null default now()
);

alter table public.ai_provider_config enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;

create policy "Super admins can manage AI provider configuration"
  on public.ai_provider_config for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "Organization members can manage AI conversations"
  on public.ai_conversations for all
  using (public.is_organization_member(organization_id))
  with check (
    public.is_organization_member(organization_id)
    and user_id = auth.uid()
  );

create policy "Organization members can manage AI messages"
  on public.ai_messages for all
  using (public.is_organization_member(organization_id))
  with check (public.is_organization_member(organization_id));

revoke all on table public.ai_provider_config from anon, authenticated;
revoke all on table public.ai_conversations from anon, authenticated;
revoke all on table public.ai_messages from anon, authenticated;
grant select on table public.ai_provider_config to authenticated;
grant select, insert, update, delete on table public.ai_conversations to authenticated;
grant select, insert on table public.ai_messages to authenticated;
