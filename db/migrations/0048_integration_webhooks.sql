-- Fase 5: Integration webhooks, deduplication, and sync tracking
-- Preparação para integração bidirecional com app.befluentschool.com.br e Beely CRM

BEGIN;

-- ═══════════════════════════════════════════════════════════════════
-- 1. Integration webhooks (recebe eventos de sistemas externos)
-- ═══════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS integration_webhooks (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source          text NOT NULL CHECK (source IN ('beely', 'app', 'asaas', 'manual')),
  event_type      text NOT NULL,
  -- Payload completo do evento (JSON)
  payload         jsonb NOT NULL DEFAULT '{}',
  -- Chave idempotente: previne replay
  idempotency_key text UNIQUE,
  -- Assinatura do webhook (HMAC-SHA256)
  signature       text,
  -- Estado do processamento
  status          text NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'processing', 'done', 'error', 'skipped')),
  error           text,
  attempts        integer NOT NULL DEFAULT 0,
  -- Metadados
  received_at     timestamptz NOT NULL DEFAULT now(),
  processed_at    timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE integration_webhooks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "iw_owner_read" ON integration_webhooks
  FOR SELECT USING (current_setting('app.role', true) = 'owner');

CREATE POLICY "iw_app_write" ON integration_webhooks
  FOR ALL USING (current_setting('app.role', true) = 'owner');

GRANT SELECT, INSERT, UPDATE ON integration_webhooks TO financeiro_app;

CREATE INDEX IF NOT EXISTS idx_iw_status ON integration_webhooks(status) WHERE status IN ('pending', 'processing');
CREATE INDEX IF NOT EXISTS idx_iw_source_event ON integration_webhooks(source, event_type);

-- ═══════════════════════════════════════════════════════════════════
-- 2. Cross-system identity mapping (deduplicação)
-- ═══════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS identity_mappings (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Canonical email (lowercase, trimmed) = chave de deduplicação
  canonical_email text NOT NULL,
  -- IDs nos sistemas externos (NULL = não existe lá)
  financeiro_student_id uuid REFERENCES students(id) ON DELETE SET NULL,
  beely_contact_id      text,
  beely_deal_id         text,
  app_user_id           text,
  -- Status do mapeamento
  status          text NOT NULL DEFAULT 'active'
                  CHECK (status IN ('active', 'conflict', 'merged', 'archived')),
  -- Quando há divergência entre sistemas
  divergence_notes text,
  -- Metadados
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (canonical_email)
);

ALTER TABLE identity_mappings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "im_owner_socio_read" ON identity_mappings
  FOR SELECT USING (current_setting('app.role', true) IN ('owner', 'socio'));

CREATE POLICY "im_owner_write" ON identity_mappings
  FOR ALL USING (current_setting('app.role', true) = 'owner');

GRANT SELECT, INSERT, UPDATE, DELETE ON identity_mappings TO financeiro_app;

CREATE INDEX IF NOT EXISTS idx_im_student ON identity_mappings(financeiro_student_id) WHERE financeiro_student_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_im_beely ON identity_mappings(beely_contact_id) WHERE beely_contact_id IS NOT NULL;

-- ═══════════════════════════════════════════════════════════════════
-- 3. Integration sync log
-- ═══════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS integration_sync_log (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source          text NOT NULL CHECK (source IN ('beely', 'app')),
  direction       text NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  entity_type     text NOT NULL,
  entity_id       text,
  action          text NOT NULL CHECK (action IN ('create', 'update', 'skip', 'error')),
  details         jsonb DEFAULT '{}',
  created_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE integration_sync_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "isl_owner_socio_read" ON integration_sync_log
  FOR SELECT USING (current_setting('app.role', true) IN ('owner', 'socio'));

CREATE POLICY "isl_app_write" ON integration_sync_log
  FOR ALL USING (current_setting('app.role', true) = 'owner');

GRANT SELECT, INSERT ON integration_sync_log TO financeiro_app;

CREATE INDEX IF NOT EXISTS idx_isl_source ON integration_sync_log(source, created_at DESC);

COMMIT;
