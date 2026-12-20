import { requireUser } from "@/lib/auth/session";
import { Policies } from "@/lib/auth/policies";
import { redirect } from "next/navigation";
import { withUser } from "@/lib/db";
import { sql } from "drizzle-orm";
import { ResponsiveTable } from "@/components/ui/responsive-table";
import { EmptyState } from "@/components/ui/responsive-table";

type AuditRow = {
  id: string;
  user_name: string | null;
  action: string;
  details: Record<string, unknown>;
  created_at: string;
  ip_address: string | null;
};

function formatAction(action: string): string {
  const labels: Record<string, string> = {
    "auth.login_failed": "Login falhou",
    "auth.login_blocked": "Login bloqueado",
    "auth.password_ok": "Senha confirmada",
    "auth.mfa_ok": "2FA confirmado",
    "auth.mfa_failed": "2FA falhou",
    "auth.logout": "Logout",
    "auth.password_changed": "Senha alterada",
    "auth.password_reset_requested": "Redefinição solicitada",
    "auth.password_reset_done": "Senha redefinida",
    "auth.session_revoked": "Sessão revogada",
    "finance.month_closed": "Mês fechado",
    "finance.month_reopened": "Mês reaberto",
    "finance.transaction_deleted": "Lançamento excluído",
    "finance.batch_categorized": "Categorização em lote",
    "bank.sync_started": "Sincronização bancária",
    "bank.sync_completed": "Sync concluída",
    "bank.connection_created": "Conexão bancária criada",
    "bank.conciliation_resolved": "Conciliação resolvida",
    "admin.user_created": "Usuário criado",
    "admin.user_updated": "Usuário atualizado",
    "admin.permission_changed": "Permissão alterada",
    "integration.beely_sync": "Sync Beely",
  };
  return labels[action] ?? action;
}

function severityColor(action: string): string {
  if (action.includes("failed") || action.includes("blocked") || action.includes("deleted")) {
    return "text-status-overdue";
  }
  if (action.startsWith("admin.") || action.includes("password") || action.includes("revoked")) {
    return "text-amber-400";
  }
  return "text-ink-300";
}

export default async function SecurityPage() {
  const user = await requireUser();
  if (!Policies.manageUsers.check(user)) redirect("/dashboard");

  const rows = await withUser(user.id, async (tx) => {
    const { rows } = await tx.execute<AuditRow>(sql`
      SELECT id, user_name, action, details, created_at, ip_address
      FROM public.v_security_audit
      LIMIT 200
    `);
    return rows;
  });

  return (
    <div>
      <h1 className="font-display text-xl font-bold text-ink-50">Auditoria de Segurança</h1>
      <p className="mt-1 text-sm text-ink-300">
        Últimas 200 ações sensíveis registradas no sistema.
      </p>

      {rows.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="Nenhum evento registrado"
            description="O log de auditoria aparece após a migração 0049 ser executada."
          />
        </div>
      ) : (
        <div className="mt-6">
          <ResponsiveTable>
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-ink-700 bg-white/[0.03] text-xs text-ink-300">
                  <th className="px-4 py-3 font-medium">Data/Hora</th>
                  <th className="px-4 py-3 font-medium">Usuário</th>
                  <th className="px-4 py-3 font-medium">Ação</th>
                  <th className="px-4 py-3 font-medium">Detalhes</th>
                  <th className="px-4 py-3 font-medium">IP</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-ink-700/70 last:border-0 hover:bg-white/[0.03]"
                  >
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-ink-300">
                      {new Date(row.created_at).toLocaleString("pt-BR", {
                        day: "2-digit",
                        month: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="px-4 py-3 text-ink-100">{row.user_name ?? "Sistema"}</td>
                    <td className={`px-4 py-3 font-medium ${severityColor(row.action)}`}>
                      {formatAction(row.action)}
                    </td>
                    <td className="max-w-[200px] truncate px-4 py-3 text-xs text-ink-500">
                      {Object.keys(row.details).length > 0
                        ? JSON.stringify(row.details)
                        : "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-ink-500">
                      {row.ip_address ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ResponsiveTable>
        </div>
      )}
    </div>
  );
}
