import { requireUser } from "@/lib/auth/session";
import { Policies } from "@/lib/auth/policies";
import { listIdentityMappings, listRecentSyncLogs, type IdentityRow, type SyncLogRow } from "@/app/actions/integration";
import { formatDateTimeBR } from "@/lib/dates";
import { IntegrationPanel } from "./integration-panel";

export default async function IntegracaoPage() {
  const user = await requireUser(Policies.ownerOrSocio);

  let mappings: IdentityRow[];
  let syncLogs: SyncLogRow[];
  try {
    [mappings, syncLogs] = await Promise.all([
      listIdentityMappings(),
      listRecentSyncLogs(),
    ]);
  } catch {
    mappings = [];
    syncLogs = [];
  }

  const conflicts = mappings.filter((m) => m.status === "conflict");
  const linked = mappings.filter((m) => m.financeiroStudentId && m.beelyContactId);
  const beelyOnly = mappings.filter((m) => !m.financeiroStudentId && m.beelyContactId);

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-ink-50">Integrações</h1>
          <p className="max-w-2xl text-sm text-ink-300">
            Mapeamento de identidades entre Financeiro, Beely CRM e App da escola.
            O email é a chave canônica de deduplicação entre os sistemas.
          </p>
        </div>
        <IntegrationPanel />
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card-premium rounded-lg p-4">
          <p className="text-xs font-medium text-ink-400">Total mapeados</p>
          <p className="mt-1 font-display text-lg font-bold text-ink-50">{mappings.length}</p>
        </div>
        <div className="card-premium rounded-lg p-4">
          <p className="text-xs font-medium text-ink-400">Vinculados (ambos)</p>
          <p className="mt-1 font-display text-lg font-bold text-status-paid">{linked.length}</p>
        </div>
        <div className="card-premium rounded-lg p-4">
          <p className="text-xs font-medium text-ink-400">Só no Beely</p>
          <p className="mt-1 font-display text-lg font-bold text-amber-400">{beelyOnly.length}</p>
        </div>
        <div className="card-premium rounded-lg p-4">
          <p className="text-xs font-medium text-ink-400">Conflitos</p>
          <p className={`mt-1 font-display text-lg font-bold ${conflicts.length > 0 ? "text-status-overdue" : "text-status-paid"}`}>
            {conflicts.length}
          </p>
        </div>
      </div>

      {conflicts.length > 0 && (
        <div className="mt-6">
          <h2 className="font-display text-base font-bold text-ink-100">
            Divergências ({conflicts.length})
          </h2>
          <div className="mt-3 space-y-2">
            {conflicts.map((c) => (
              <div key={c.id} className="card-premium rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-ink-50">{c.canonicalEmail}</p>
                    <p className="mt-0.5 text-xs text-status-overdue">{c.divergenceNotes}</p>
                  </div>
                  <span className="rounded-full bg-status-overdue-bg px-2 py-0.5 text-[10px] font-semibold text-status-overdue">
                    Conflito
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-xs text-ink-400">
                  <div>Financeiro: {c.financeiroStudentId ? "✓ vinculado" : "—"}</div>
                  <div>Beely: {c.beelyContactId ? "✓ vinculado" : "—"}</div>
                  <div>App: {c.appUserId ? "✓ vinculado" : "—"}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-6">
        <h2 className="font-display text-base font-bold text-ink-100">
          Mapeamentos ativos ({mappings.length})
        </h2>
        <div className="card-premium mt-3 overflow-x-auto rounded-md">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-ink-700 bg-white/[0.03] text-xs text-ink-300">
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Financeiro</th>
                <th className="px-4 py-3 font-medium">Beely</th>
                <th className="px-4 py-3 font-medium">App</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {mappings.slice(0, 50).map((m) => (
                <tr key={m.id} className="border-b border-ink-700/70 last:border-0 hover:bg-white/[0.03]">
                  <td className="px-4 py-3 text-ink-100">{m.canonicalEmail}</td>
                  <td className="px-4 py-3">
                    {m.financeiroStudentId ? (
                      <span className="text-status-paid">✓</span>
                    ) : (
                      <span className="text-ink-500">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {m.beelyContactId ? (
                      <span className="text-status-paid">✓</span>
                    ) : (
                      <span className="text-ink-500">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {m.appUserId ? (
                      <span className="text-status-paid">✓</span>
                    ) : (
                      <span className="text-ink-500">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        m.status === "active"
                          ? "bg-status-paid-bg text-status-paid"
                          : m.status === "conflict"
                            ? "bg-status-overdue-bg text-status-overdue"
                            : "bg-ink-800 text-ink-400"
                      }`}
                    >
                      {m.status}
                    </span>
                  </td>
                </tr>
              ))}
              {mappings.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-ink-500">
                    Nenhum mapeamento ainda. Clique em &quot;Sincronizar Beely&quot; para iniciar.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {syncLogs.length > 0 && (
        <div className="mt-6">
          <h2 className="font-display text-base font-bold text-ink-100">
            Log de sincronização (últimos 100)
          </h2>
          <div className="card-premium mt-3 overflow-x-auto rounded-md">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-ink-700 bg-white/[0.03] text-ink-300">
                  <th className="px-3 py-2 font-medium">Data</th>
                  <th className="px-3 py-2 font-medium">Fonte</th>
                  <th className="px-3 py-2 font-medium">Entidade</th>
                  <th className="px-3 py-2 font-medium">Ação</th>
                  <th className="px-3 py-2 font-medium">Detalhes</th>
                </tr>
              </thead>
              <tbody>
                {syncLogs.map((log) => (
                  <tr key={log.id} className="border-b border-ink-700/50 last:border-0">
                    <td className="px-3 py-2 text-ink-400">{formatDateTimeBR(log.createdAt)}</td>
                    <td className="px-3 py-2 text-ink-300">{log.source}</td>
                    <td className="px-3 py-2 text-ink-300">{log.entityType}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          log.action === "create"
                            ? "bg-status-paid-bg text-status-paid"
                            : log.action === "error"
                              ? "bg-status-overdue-bg text-status-overdue"
                              : "bg-ink-800 text-ink-300"
                        }`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="max-w-xs truncate px-3 py-2 text-ink-500">
                      {log.details?.email ? String(log.details.email) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="mt-8 rounded-md border border-ink-700/60 bg-ink-800/30 p-5 text-sm text-ink-400">
        <h3 className="font-display text-sm font-bold text-ink-200">
          Integração com app.befluentschool.com.br
        </h3>
        <p className="mt-2">
          A integração com o app da escola está preparada na arquitetura (tabela
          <code className="mx-1 rounded bg-ink-800 px-1">identity_mappings.app_user_id</code>,
          webhook handler, e campo
          <code className="mx-1 rounded bg-ink-800 px-1">integration_webhooks.source = &apos;app&apos;</code>).
          Para ativar, é necessário mapear o schema do app e configurar os webhooks.
        </p>
        <p className="mt-2 text-xs text-ink-500">
          Próximo passo: obter acesso de leitura ao banco do app ou sua API, mapear as
          entidades (aluno, aula, contrato) e ativar a sincronização bidirecional.
        </p>
      </div>
    </div>
  );
}
