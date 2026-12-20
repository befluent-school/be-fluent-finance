import { requireUser } from "@/lib/auth/session";
import { Policies } from "@/lib/auth/policies";
import { listConsents } from "@/app/actions/open-finance";
import { formatDateTimeBR } from "@/lib/dates";
import { OpenFinancePanel } from "./open-finance-panel";

export default async function OpenFinancePage() {
  const user = await requireUser(Policies.ownerOrSocio);

  const consents = await listConsents();

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-ink-50">Open Finance</h1>
          <p className="max-w-2xl text-sm text-ink-300">
            Gerencie os consentimentos de acesso às APIs bancárias. Hoje a Be Fluent usa
            APIs diretas (ASAAS e Inter PJ). Quando necessário, um agregador Open Finance
            (Pluggy, TecnoSpeed ou Belvo) pode ser ativado sem alterar a arquitetura.
          </p>
        </div>
      </div>

      <div className="mt-4 rounded-md border border-amber-500/20 bg-amber-500/[0.06] px-4 py-3 text-xs text-ink-300">
        <strong>API direta vs. Open Finance:</strong> As APIs diretas (ASAAS, Inter PJ) são
        mais baratas e rápidas. O Open Finance (via agregador) só será necessário se a escola
        tiver 3+ bancos, ou o custo do agregador for menor que o custo operacional de
        conciliação manual, ou houver requisito legal/regulatório.
      </div>

      <div className="mt-6">
        <h2 className="font-display text-base font-bold text-ink-100">Consentimentos ativos</h2>

        {consents.length === 0 ? (
          <div className="mt-4 rounded-md border border-ink-700 bg-ink-800/40 p-6 text-center text-sm text-ink-400">
            Nenhum consentimento registrado. Os consentimentos são criados automaticamente
            ao configurar uma conexão bancária com API direta.
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {consents.map((c) => (
              <div key={c.id} className="card-premium rounded-lg p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-sm font-bold text-ink-50">
                        {c.providerLabel}
                      </h3>
                      <span className="rounded-full bg-ink-800 px-2 py-0.5 text-[10px] uppercase text-ink-400">
                        {c.aggregator === "direct_api" ? "API Direta" : c.aggregator}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-ink-400">
                      Escopos: {c.scopes.join(", ") || "nenhum"}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      c.status === "active"
                        ? "bg-status-paid-bg text-status-paid"
                        : c.status === "expired"
                          ? "bg-amber-500/10 text-amber-400"
                          : c.status === "revoked"
                            ? "bg-ink-800 text-ink-500"
                            : "bg-status-overdue-bg text-status-overdue"
                    }`}
                  >
                    {c.status === "active"
                      ? "Ativo"
                      : c.status === "expired"
                        ? "Expirado"
                        : c.status === "revoked"
                          ? "Revogado"
                          : c.status === "pending"
                            ? "Pendente"
                            : "Erro"}
                  </span>
                </div>

                <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-ink-400 sm:grid-cols-4">
                  <div>
                    <span className="text-ink-500">Consentido em</span>
                    <p>{c.consentedAt ? formatDateTimeBR(c.consentedAt) : "—"}</p>
                  </div>
                  <div>
                    <span className="text-ink-500">Expira em</span>
                    <p>{c.expiresAt ? formatDateTimeBR(c.expiresAt) : "—"}</p>
                  </div>
                </div>

                {c.lastError && (
                  <p className="mt-2 text-xs text-status-overdue">{c.lastError}</p>
                )}

                {c.status === "active" && (
                  <OpenFinancePanel consentId={c.id} />
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-8 rounded-md border border-ink-700 bg-ink-800/40 p-5">
        <h2 className="font-display text-base font-bold text-ink-100">
          Quando ativar Open Finance?
        </h2>
        <ul className="mt-3 space-y-2 text-sm text-ink-300">
          <li className="flex gap-2">
            <span className="mt-0.5 text-amber-400">→</span>
            <span>
              <strong>3+ bancos:</strong> quando a escola tiver contas em três ou mais
              instituições financeiras
            </span>
          </li>
          <li className="flex gap-2">
            <span className="mt-0.5 text-amber-400">→</span>
            <span>
              <strong>Custo-benefício:</strong> quando o custo do agregador for menor que o
              custo operacional de conciliação manual
            </span>
          </li>
          <li className="flex gap-2">
            <span className="mt-0.5 text-amber-400">→</span>
            <span>
              <strong>Requisito legal:</strong> se houver obrigação regulatória de usar Open
              Finance
            </span>
          </li>
        </ul>
        <div className="mt-4 text-xs text-ink-500">
          Agregadores compatíveis: Pluggy (prioridade — já foi usado, SDK Node), TecnoSpeed
          PlugBank, Belvo. A arquitetura interna já suporta qualquer um deles via interface
          <code className="mx-1 rounded bg-ink-800 px-1">BankConnector</code>.
        </div>
      </div>
    </div>
  );
}
