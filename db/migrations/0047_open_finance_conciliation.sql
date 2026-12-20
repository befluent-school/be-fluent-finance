-- Fase 4: Open Finance consent layer + conciliation scoring
-- Tabelas prontas para agregador futuro (Pluggy/Belvo/TecnoSpeed)
-- e conciliação com score de confiança.

BEGIN;

-- ═══════════════════════════════════════════════════════════════════
-- 1. Open Finance consents (pronto para agregador futuro)
-- ═══════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS open_finance_consents (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bank_provider_id uuid NOT NULL REFERENCES bank_providers(id) ON DELETE CASCADE,
  aggregator      text NOT NULL DEFAULT 'direct_api',
  -- Status do consentimento: pending → active → expired/revoked
  status          text NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'active', 'expired', 'revoked', 'error')),
  -- ID do consentimento no agregador (quando usar Open Finance real)
  external_consent_id text,
  -- Escopos autorizados (ex: ACCOUNTS_READ, TRANSACTIONS_READ)
  scopes          text[] NOT NULL DEFAULT '{}',
  -- Dados do consentimento
  consented_at    timestamptz,
  expires_at      timestamptz,
  revoked_at      timestamptz,
  last_error      text,
  -- Metadados
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE open_finance_consents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ofc_owner_socio_read" ON open_finance_consents
  FOR SELECT USING (
    current_setting('app.role', true) IN ('owner', 'socio')
  );

CREATE POLICY "ofc_owner_write" ON open_finance_consents
  FOR ALL USING (
    current_setting('app.role', true) = 'owner'
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON open_finance_consents TO financeiro_app;

-- ═══════════════════════════════════════════════════════════════════
-- 2. Conciliation scores (match confidence between transactions)
-- ═══════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS conciliation_matches (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Transação importada (do extrato ou API)
  source_txn_id   uuid NOT NULL REFERENCES cash_transactions(id) ON DELETE CASCADE,
  -- Transação candidata a par (manual, cobrança, etc)
  target_txn_id   uuid NOT NULL REFERENCES cash_transactions(id) ON DELETE CASCADE,
  -- Score de confiança: 0–100
  score           integer NOT NULL CHECK (score >= 0 AND score <= 100),
  -- Fatores que compõem o score (para explicabilidade)
  factors         jsonb NOT NULL DEFAULT '{}',
  -- Status: suggested (IA/regra sugeriu), confirmed (humano aprovou),
  --         rejected (humano rejeitou), auto (match automático por dedupe)
  status          text NOT NULL DEFAULT 'suggested'
                  CHECK (status IN ('suggested', 'confirmed', 'rejected', 'auto')),
  confirmed_by    uuid REFERENCES iam.users(id),
  confirmed_at    timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source_txn_id, target_txn_id)
);

ALTER TABLE conciliation_matches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "cm_owner_socio_read" ON conciliation_matches
  FOR SELECT USING (
    current_setting('app.role', true) IN ('owner', 'socio')
  );

CREATE POLICY "cm_owner_socio_write" ON conciliation_matches
  FOR ALL USING (
    current_setting('app.role', true) IN ('owner', 'socio')
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON conciliation_matches TO financeiro_app;

-- Índices para buscas de conciliação
CREATE INDEX IF NOT EXISTS idx_cm_source ON conciliation_matches(source_txn_id);
CREATE INDEX IF NOT EXISTS idx_cm_target ON conciliation_matches(target_txn_id);
CREATE INDEX IF NOT EXISTS idx_cm_status_score ON conciliation_matches(status, score DESC);

-- ═══════════════════════════════════════════════════════════════════
-- 3. Adicionar campo de saldo conciliado em bank_providers
-- ═══════════════════════════════════════════════════════════════════
ALTER TABLE bank_providers
  ADD COLUMN IF NOT EXISTS conciliated_through date,
  ADD COLUMN IF NOT EXISTS conciliation_gap numeric(12,2);

-- ═══════════════════════════════════════════════════════════════════
-- 4. View: saúde das conexões bancárias
-- ═══════════════════════════════════════════════════════════════════
CREATE OR REPLACE VIEW v_bank_health AS
SELECT
  bp.id,
  bp.provider,
  bp.label,
  bp.active,
  bp.last_status,
  bp.last_error,
  bp.last_synced_at,
  bp.last_imported_count,
  bp.bank_balance,
  bp.bank_balance_at,
  bp.opening_balance,
  bp.opening_balance_date,
  bp.sync_window_days,
  bp.conciliated_through,
  bp.conciliation_gap,
  -- Saldo calculado (soma de cash_transactions desta conta)
  COALESCE(tx_summary.calculated_balance, 0) AS calculated_balance,
  COALESCE(tx_summary.total_entries, 0) AS total_entries,
  COALESCE(tx_summary.total_exits, 0) AS total_exits,
  COALESCE(tx_summary.txn_count, 0) AS txn_count,
  COALESCE(tx_summary.uncategorized_count, 0) AS uncategorized_count,
  COALESCE(tx_summary.last_txn_date, bp.opening_balance_date) AS last_txn_date,
  -- Dias desde última sync
  CASE
    WHEN bp.last_synced_at IS NOT NULL
    THEN EXTRACT(EPOCH FROM (now() - bp.last_synced_at)) / 3600
    ELSE NULL
  END AS hours_since_sync,
  -- Consentimento Open Finance
  ofc.status AS consent_status,
  ofc.expires_at AS consent_expires_at
FROM bank_providers bp
LEFT JOIN LATERAL (
  SELECT
    SUM(CASE WHEN ct.type = 'entrada' THEN ct.amount ELSE -ct.amount END) AS calculated_balance,
    SUM(CASE WHEN ct.type = 'entrada' THEN ct.amount ELSE 0 END) AS total_entries,
    SUM(CASE WHEN ct.type = 'saida' THEN ct.amount ELSE 0 END) AS total_exits,
    COUNT(*) AS txn_count,
    COUNT(*) FILTER (WHERE ct.category_id IS NULL) AS uncategorized_count,
    MAX(ct.date) AS last_txn_date
  FROM cash_transactions ct
  WHERE ct.bank_provider_id = bp.id
) tx_summary ON true
LEFT JOIN LATERAL (
  SELECT ofc2.status, ofc2.expires_at
  FROM open_finance_consents ofc2
  WHERE ofc2.bank_provider_id = bp.id
  ORDER BY ofc2.created_at DESC
  LIMIT 1
) ofc ON true;

GRANT SELECT ON v_bank_health TO financeiro_app;

COMMIT;
