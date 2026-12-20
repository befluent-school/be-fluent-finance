import { formatDateTimeBR } from "@/lib/dates";
import Link from "next/link";
import { asc } from "drizzle-orm";
import { requireUser } from "@/lib/auth/session";
import { Policies } from "@/lib/auth/policies";
import { withUser } from "@/lib/db";
import { bankProviders } from "@/lib/db/schema";
import { decryptCredentials } from "@/lib/bank/credentials";
import { getBankHealth, summarizeBankHealth } from "@/lib/queries/bank-health";
import { formatCurrencyBRL } from "@shared/finance";
import { NewProviderForm } from "./new-provider-form";
import { ProviderCard } from "./provider-card";

function fmtDateTime(iso: string | null): string {
  if (!iso) return "nunca";
  return formatDateTimeBR(iso);
}

function HealthKpi({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "positive" | "negative" | "warning" }) {
  const toneClass =
    tone === "positive" ? "text-status-paid" :
    tone === "negative" ? "text-status-overdue" :
    tone === "warning" ? "text-amber-400" :
    "text-ink-50";
  return (
    <div className="card-premium rounded-lg p-4">
      <p className="text-xs font-medium text-ink-400">{label}</p>
      <p className={`mt-1 font-display text-lg font-bold ${toneClass}`}>{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-ink-500">{hint}</p>}
    </div>
  );
}

export default async function ConexoesPage() {
  const user = await requireUser();
  if (!Policies.manageFinance.check(user)) {
    return (
      <div className="rounded-md border border-ink-700 bg-ink-800/40 p-6 text-sm text-ink-300">
        Esta área é restrita a sócios.
      </div>
    );
  }

  const [providers, healthRows] = await withUser(user.id, async (tx) => {
    const provs = await tx.select().from(bankProviders).orderBy(asc(bankProviders.label));
    let health;
    try {
      health = await getBankHealth(tx);
    } catch {
      health = null;
    }
    return [provs, health] as const;
  });

  const summary = healthRows ? summarizeBankHealth(healthRows) : null;

  const cards = providers.map((p) => {
    const creds = decryptCredentials(p.credentialsEnc);
    const configured =
      p.provider === "asaas"
        ? Boolean(creds.api_key)
        : p.provider === "inter"
          ? Boolean(creds.client_id && creds.client_secret && creds.certificate && creds.private_key)
          : p.provider === "generic_api"
            ? Boolean(creds.api_key && p.config && (p.config as Record<string, unknown>).base_url)
            : Object.keys(creds).length > 0;

    const healthRow = healthRows?.find((h) => h.id === p.id);

    return {
      id: p.id,
      provider: p.provider,
      label: p.label,
      active: p.active,
      configured,
      syncWindowDays: p.syncWindowDays,
      config: (p.config ?? {}) as Record<string, unknown>,
      lastStatus: p.lastStatus,
      lastError: p.lastError,
      lastSyncedAt: fmtDateTime(p.lastSyncedAt),
      lastImportedCount: p.lastImportedCount,
      openingBalance: p.openingBalance ?? null,
      openingBalanceDate: p.openingBalanceDate ?? null,
      hasCreds: {
        api_key: Boolean(creds.api_key),
        client_id: Boolean(creds.client_id),
        client_secret: Boolean(creds.client_secret),
        certificate: Boolean(creds.certificate),
        private_key: Boolean(creds.private_key),
      },
      health: healthRow ? {
        bankBalance: healthRow.bank_balance,
        calculatedBalance: healthRow.calculated_balance,
        txnCount: healthRow.txn_count,
        uncategorizedCount: healthRow.uncategorized_count,
        lastTxnDate: healthRow.last_txn_date,
        hoursSinceSync: healthRow.hours_since_sync,
        consentStatus: healthRow.consent_status,
      } : undefined,
    };
  });

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-ink-50">Conexões bancárias</h1>
          <p className="max-w-2xl text-sm text-ink-300">
            Conecte bancos pelas APIs oficiais para que entradas e saídas apareçam
            automaticamente no Fluxo de Caixa. As credenciais ficam cifradas no servidor
            e nunca saem da tela.
          </p>
        </div>
        <NewProviderForm />
      </div>

      {summary && summary.totalProviders > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <HealthKpi
            label="Conexões ativas"
            value={`${summary.activeProviders}/${summary.totalProviders}`}
            tone={summary.healthyProviders === summary.activeProviders ? "positive" : "warning"}
            hint={summary.healthyProviders < summary.activeProviders
              ? `${summary.activeProviders - summary.healthyProviders} com erro`
              : "Todas saudáveis"}
          />
          <HealthKpi
            label="Saldo bancário"
            value={summary.totalBalance > 0 ? formatCurrencyBRL(summary.totalBalance) : "—"}
            hint="Saldo reportado pelo banco"
          />
          <HealthKpi
            label="Saldo calculado"
            value={formatCurrencyBRL(summary.totalCalculatedBalance)}
            hint="Soma das transações importadas"
            tone={summary.totalBalance > 0 && Math.abs(summary.totalBalance - summary.totalCalculatedBalance) > 100
              ? "warning" : undefined}
          />
          <HealthKpi
            label="Sem categoria"
            value={String(summary.totalUncategorized)}
            tone={summary.totalUncategorized > 0 ? "warning" : "positive"}
            hint={summary.totalUncategorized > 0
              ? "Clique em Categorizar no menu"
              : "Tudo categorizado"}
          />
        </div>
      )}

      <div className="mt-4 rounded-md border border-amber-500/20 bg-amber-500/[0.06] px-4 py-3 text-xs text-ink-300">
        A sincronização roda automaticamente (a cada poucas horas ao abrir o app, e de hora em
        hora quando o agendador do sistema está configurado — ver{" "}
        <code className="rounded bg-ink-800 px-1">deploy/AUTOMACAO.md</code>). Você também pode
        clicar em <strong>Sincronizar agora</strong> a qualquer momento. Impostos (DAS) você
        continua lançando manualmente em <Link href="/contas" className="text-amber-300 underline">Contas a Pagar</Link>.
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {cards.length === 0 && (
          <div className="rounded-md border border-ink-700 bg-ink-800/40 p-6 text-sm text-ink-300">
            Nenhuma conexão ainda. Clique em &quot;Nova conexão&quot;.
          </div>
        )}
        {cards.map((c) => (
          <ProviderCard key={c.id} data={c} />
        ))}
      </div>
    </div>
  );
}
