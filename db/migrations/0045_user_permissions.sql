-- Permissões granulares por usuário.
--
-- Até agora as permissões eram atribuídas por PAPEL (role_permissions).
-- Carlos quer poder selecionar quais informações cada pessoa pode ver
-- ao cadastrar um novo usuário. Esta migration adiciona:
--
-- 1. user_permissions: permissões individuais (override do papel)
-- 2. Novas permissões para recursos que antes eram controlados só por papel
-- 3. Função auxiliar que resolve permissões efetivas (papel + individuais)

-- Novas permissões para controle granular de leitura/escrita
insert into public.permissions (code, description) values
  ('view_students',       'Ver lista de alunos e matrículas'),
  ('view_invoices',       'Ver mensalidades e cobranças'),
  ('view_cash_flow',      'Ver fluxo de caixa e extrato'),
  ('view_taxes',          'Ver impostos (Simples Nacional / DAS)'),
  ('view_annual_report',  'Ver relatório anual'),
  ('view_targets',        'Ver metas e indicadores'),
  ('view_automation',     'Ver automação (rollover, sync)'),
  ('manage_students',     'Cadastrar e editar alunos e matrículas'),
  ('manage_plans',        'Editar planos e preços'),
  ('manage_teachers',     'Cadastrar e editar professores e folha'),
  ('manage_cash',         'Lançar entradas e saídas manuais'),
  ('manage_bank',         'Gerenciar conexões bancárias e importar extrato'),
  ('manage_taxes',        'Gerenciar apuração de impostos'),
  ('manage_automation',   'Gerenciar rollover e sincronização bancária'),
  ('manage_targets',      'Cadastrar e editar metas')
on conflict (code) do nothing;

-- owner: ganha todas as novas permissões automaticamente
insert into public.role_permissions (role, permission_id)
select 'owner', id from public.permissions
where code not in (select p.code from public.permissions p
  join public.role_permissions rp on rp.permission_id = p.id
  where rp.role = 'owner')
on conflict do nothing;

-- socio: ganha permissões de leitura + manage de alunos e mensalidades
insert into public.role_permissions (role, permission_id)
select 'socio', id from public.permissions
where code in (
  'view_students', 'view_invoices', 'view_cash_flow', 'view_taxes',
  'view_annual_report', 'view_targets', 'view_automation',
  'manage_students', 'manage_cash'
)
on conflict do nothing;

-- funcionario: leitura básica + operação de alunos e mensalidades
insert into public.role_permissions (role, permission_id)
select 'funcionario', id from public.permissions
where code in (
  'view_students', 'view_invoices', 'view_targets',
  'manage_students'
)
on conflict do nothing;

-- Tabela de permissões individuais por usuário
-- grant = permissão concedida além do papel; revoke = permissão retirada do papel
create table if not exists public.user_permissions (
  user_id    uuid not null references iam.users(id) on delete cascade,
  permission_id uuid not null references public.permissions(id) on delete cascade,
  granted    boolean not null default true,
  granted_by uuid references iam.users(id),
  created_at timestamptz not null default now(),
  primary key (user_id, permission_id)
);

-- RLS: somente owner pode ler/escrever user_permissions
alter table public.user_permissions enable row level security;

create policy user_permissions_owner_read on public.user_permissions
  for select using (
    exists (select 1 from public.profiles where id = current_setting('app.user_id')::uuid and role = 'owner')
  );

create policy user_permissions_owner_write on public.user_permissions
  for all using (
    exists (select 1 from public.profiles where id = current_setting('app.user_id')::uuid and role = 'owner')
  );

-- Função que resolve as permissões efetivas de um usuário:
-- (permissões do papel) + (grants individuais) - (revokes individuais)
create or replace function public.effective_permissions(p_user_id uuid)
returns text[] language sql stable security invoker as $$
  select coalesce(array_agg(distinct code), '{}')
  from (
    -- Permissões pelo papel
    select p.code
    from public.profiles pr
    join public.role_permissions rp on rp.role = pr.role
    join public.permissions p on p.id = rp.permission_id
    where pr.id = p_user_id
      and not exists (
        select 1 from public.user_permissions up
        where up.user_id = p_user_id and up.permission_id = p.id and up.granted = false
      )
    union
    -- Grants individuais
    select p.code
    from public.user_permissions up
    join public.permissions p on p.id = up.permission_id
    where up.user_id = p_user_id and up.granted = true
  ) combined
$$;
