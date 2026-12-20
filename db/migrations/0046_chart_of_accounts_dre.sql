-- Fase 3: Plano de contas hierárquico + DRE gerencial + fechamento mensal.
-- Adiciona agrupamento por grupo contábil (account_group) às categorias,
-- cria a view de DRE por competência e a tabela de fechamento mensal.

-- 1) Expandir cost_categories com grupo contábil e hierarquia
alter table public.cost_categories
  add column if not exists account_group text,
  add column if not exists parent_id uuid references public.cost_categories(id),
  add column if not exists sort_order integer not null default 0;

comment on column public.cost_categories.account_group is
  'Grupo DRE: receita_bruta, deducao, custo_direto, desp_marketing, desp_pessoal, desp_tecnologia, desp_servicos, desp_outros, imposto';

-- 2) Mapear categorias existentes ao plano de contas
update public.cost_categories set account_group = 'receita_bruta', sort_order = 10
  where name = 'Mensalidade de Aluno';
update public.cost_categories set account_group = 'receita_bruta', sort_order = 20
  where name = 'Outras Receitas';
update public.cost_categories set account_group = 'deducao', sort_order = 30
  where name = 'Taxas Asaas';
update public.cost_categories set account_group = 'deducao', sort_order = 31
  where name = 'Antecipação de Recebíveis';
update public.cost_categories set account_group = 'custo_direto', sort_order = 40
  where name = 'Pagamento Professores';
update public.cost_categories set account_group = 'desp_marketing', sort_order = 50
  where name = 'Marketing e Vendas';
update public.cost_categories set account_group = 'desp_marketing', sort_order = 51
  where name = 'Design de Conteúdo';
update public.cost_categories set account_group = 'desp_marketing', sort_order = 52
  where name = 'Edição de Conteúdo';
update public.cost_categories set account_group = 'desp_marketing', sort_order = 53
  where name = 'Criação de Conteúdo';
update public.cost_categories set account_group = 'desp_marketing', sort_order = 54
  where name = 'Criação de Apresentações';
update public.cost_categories set account_group = 'desp_pessoal', sort_order = 60
  where name = 'Sócio Administrativo (Pró-labore)';
update public.cost_categories set account_group = 'desp_pessoal', sort_order = 61
  where name = 'Colaborador (Estagiário/Atendente)';
update public.cost_categories set account_group = 'desp_tecnologia', sort_order = 70
  where name = 'API para WhatsApp (Z-API)';
update public.cost_categories set account_group = 'desp_tecnologia', sort_order = 71
  where name = 'Fluxos de Automação (N8N)';
update public.cost_categories set account_group = 'desp_servicos', sort_order = 80
  where name = 'Assessoria Contábil';
update public.cost_categories set account_group = 'desp_servicos', sort_order = 81
  where name = 'Jurídico';
update public.cost_categories set account_group = 'imposto', sort_order = 90
  where name = 'Impostos';
-- Categorias de controle (não impactam DRE)
update public.cost_categories set account_group = 'controle', sort_order = 100
  where name in ('Transferência entre Contas', 'Não é Receita', 'Outro');

-- Fallback para categorias sem grupo (futuras)
update public.cost_categories set account_group = 'desp_outros', sort_order = 85
  where account_group is null;

-- 3) Adicionar novas categorias que faltam no plano de contas
insert into public.cost_categories (name, type, account_group, sort_order) values
  ('Taxas Bancárias', 'variable', 'deducao', 32),
  ('Descontos Concedidos', 'variable', 'deducao', 33),
  ('Ferramentas e SaaS', 'fixed', 'desp_tecnologia', 72),
  ('Outros Custos Operacionais', 'variable', 'desp_outros', 86)
on conflict (name) do update set
  account_group = excluded.account_group,
  sort_order = excluded.sort_order;

-- 4) DRE gerencial por mês de competência (caixa)
-- Usa cash_transactions, que é a fonte confiável após a importação de extratos.
-- Exclui transferências entre contas e saldos iniciais.
create or replace view public.v_dre_mensal
with (security_invoker = true) as
with base as (
  select
    date_trunc('month', ct.date)::date as reference_month,
    coalesce(cc.account_group, 'desp_outros') as account_group,
    ct.type,
    ct.amount
  from public.cash_transactions ct
  left join public.cost_categories cc on cc.id = ct.category_id
  where ct.source <> 'opening'
    and coalesce(cc.name, '') <> 'Transferência entre Contas'
),
grouped as (
  select
    reference_month,
    account_group,
    sum(case when type = 'entrada' then amount else 0 end) as entradas,
    sum(case when type = 'saida' then amount else 0 end) as saidas
  from base
  group by reference_month, account_group
)
select
  reference_month,
  -- Receita Bruta
  coalesce(sum(entradas) filter (where account_group = 'receita_bruta'), 0) as receita_bruta,
  -- Deduções
  coalesce(sum(saidas) filter (where account_group = 'deducao'), 0) as deducoes,
  -- Receita Líquida = Receita Bruta - Deduções
  coalesce(sum(entradas) filter (where account_group = 'receita_bruta'), 0)
    - coalesce(sum(saidas) filter (where account_group = 'deducao'), 0) as receita_liquida,
  -- Custos Diretos
  coalesce(sum(saidas) filter (where account_group = 'custo_direto'), 0) as custos_diretos,
  -- Margem de Contribuição = Receita Líquida - Custos Diretos
  coalesce(sum(entradas) filter (where account_group = 'receita_bruta'), 0)
    - coalesce(sum(saidas) filter (where account_group = 'deducao'), 0)
    - coalesce(sum(saidas) filter (where account_group = 'custo_direto'), 0) as margem_contribuicao,
  -- Despesas Operacionais (sub-totais)
  coalesce(sum(saidas) filter (where account_group = 'desp_marketing'), 0) as desp_marketing,
  coalesce(sum(saidas) filter (where account_group = 'desp_pessoal'), 0) as desp_pessoal,
  coalesce(sum(saidas) filter (where account_group = 'desp_tecnologia'), 0) as desp_tecnologia,
  coalesce(sum(saidas) filter (where account_group = 'desp_servicos'), 0) as desp_servicos,
  coalesce(sum(saidas) filter (where account_group = 'desp_outros'), 0) as desp_outros,
  -- Total Despesas Operacionais
  coalesce(sum(saidas) filter (where account_group like 'desp_%'), 0) as total_desp_operacionais,
  -- Resultado Operacional (EBITDA) = Margem - Despesas Operacionais
  coalesce(sum(entradas) filter (where account_group = 'receita_bruta'), 0)
    - coalesce(sum(saidas) filter (where account_group = 'deducao'), 0)
    - coalesce(sum(saidas) filter (where account_group = 'custo_direto'), 0)
    - coalesce(sum(saidas) filter (where account_group like 'desp_%'), 0) as resultado_operacional,
  -- Impostos
  coalesce(sum(saidas) filter (where account_group = 'imposto'), 0) as impostos,
  -- Resultado Líquido
  coalesce(sum(entradas) filter (where account_group = 'receita_bruta'), 0)
    - coalesce(sum(saidas) filter (where account_group = 'deducao'), 0)
    - coalesce(sum(saidas) filter (where account_group = 'custo_direto'), 0)
    - coalesce(sum(saidas) filter (where account_group like 'desp_%'), 0)
    - coalesce(sum(saidas) filter (where account_group = 'imposto'), 0) as resultado_liquido
from grouped
group by reference_month
order by reference_month;

-- Grants
grant select on public.v_dre_mensal to financeiro_app;

-- 5) Tabela de fechamento mensal
create table if not exists public.monthly_closings (
  id uuid primary key default gen_random_uuid(),
  reference_month date not null unique,
  closed_by uuid not null references iam.users(id),
  closed_at timestamptz not null default now(),
  notes text,
  revenue_snapshot numeric(12,2),
  expenses_snapshot numeric(12,2),
  net_result_snapshot numeric(12,2)
);

alter table public.monthly_closings enable row level security;
create policy "owner_socio_read_closings" on public.monthly_closings
  for select using (
    exists (
      select 1 from public.profiles p
      where p.id = current_setting('app.user_id')::uuid
        and p.role in ('owner', 'socio')
    )
  );
create policy "owner_manage_closings" on public.monthly_closings
  for all using (
    exists (
      select 1 from public.profiles p
      where p.id = current_setting('app.user_id')::uuid
        and p.role = 'owner'
    )
  );

grant select, insert, delete on public.monthly_closings to financeiro_app;
