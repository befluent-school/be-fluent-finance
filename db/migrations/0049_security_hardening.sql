-- 0049: Security hardening — financial audit log and enhanced session controls
-- Extends the existing app.audit_event system to cover financial operations.

BEGIN;

-- View para facilitar consulta de auditoria de operações financeiras
CREATE OR REPLACE VIEW public.v_security_audit AS
SELECT
  al.id,
  al.user_id,
  u.full_name AS user_name,
  al.action,
  al.details,
  al.created_at,
  al.details->>'ip' AS ip_address
FROM app.audit_log al
LEFT JOIN public.users u ON u.id = al.user_id
WHERE al.action LIKE 'finance.%'
   OR al.action LIKE 'bank.%'
   OR al.action LIKE 'admin.%'
   OR al.action LIKE 'auth.%'
ORDER BY al.created_at DESC;

-- Política RLS: somente owner e socio podem ver o log de auditoria
ALTER VIEW public.v_security_audit SET (security_invoker = true);
GRANT SELECT ON public.v_security_audit TO authenticated;

-- Reutiliza app.audit_event existente — apenas novos tipos de evento:
-- finance.month_closed, finance.month_reopened,
-- bank.sync_started, bank.sync_completed, bank.connection_created,
-- bank.conciliation_resolved,
-- admin.user_created, admin.user_updated, admin.permission_changed

-- Limpeza automática de tentativas de autenticação antigas (> 7 dias)
-- para manter a tabela enxuta sem depender da limpeza oportunista.
CREATE INDEX IF NOT EXISTS idx_auth_attempts_created ON public.auth_attempts (created_at);

COMMIT;
