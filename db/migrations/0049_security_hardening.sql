-- 0049: Security hardening — expand audit_event to accept financial events
-- and create a consolidated security audit view.

BEGIN;

-- 1. Expandir app.audit_event para aceitar prefixos além de auth.*
CREATE OR REPLACE FUNCTION app.audit_event(p_user_id uuid, p_action text, p_details jsonb)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_prefix text;
begin
  v_prefix := split_part(p_action, '.', 1);
  if v_prefix not in ('auth', 'finance', 'bank', 'admin', 'integration') then
    raise exception 'app.audit_event: prefixo "%" nao permitido', v_prefix;
  end if;
  insert into public.audit_log (user_id, action, table_name, record_id, new_data)
  values (
    p_user_id,
    p_action,
    v_prefix,
    coalesce(p_user_id::text, 'system'),
    p_details
  );
end;
$function$;

-- 2. View consolidada de auditoria de segurança
CREATE OR REPLACE VIEW public.v_security_audit AS
SELECT
  al.id,
  al.user_id,
  p.full_name AS user_name,
  al.action,
  al.new_data AS details,
  al.created_at,
  al.new_data->>'ip' AS ip_address
FROM public.audit_log al
LEFT JOIN public.profiles p ON p.id = al.user_id
WHERE al.action LIKE 'finance.%'
   OR al.action LIKE 'bank.%'
   OR al.action LIKE 'admin.%'
   OR al.action LIKE 'integration.%'
   OR al.action LIKE 'auth.%'
ORDER BY al.created_at DESC;

ALTER VIEW public.v_security_audit SET (security_invoker = true);
GRANT SELECT ON public.v_security_audit TO financeiro_app;

-- 3. Índice para limpeza de auth_attempts
CREATE INDEX IF NOT EXISTS idx_auth_attempts_created ON public.auth_attempts (created_at);

COMMIT;
