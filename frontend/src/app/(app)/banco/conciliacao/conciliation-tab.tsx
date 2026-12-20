"use client";

import { useState, useTransition } from "react";
import {
  runConciliation,
  resolveMatch,
  type ConciliationMatchRow,
} from "@/app/actions/conciliation";
import { formatCurrencyBRL } from "@shared/finance";
import { formatDateBR } from "@/lib/dates";

type Provider = { id: string; label: string; provider: string };

function ScoreBadge({ score }: { score: number }) {
  const color =
    score >= 85 ? "bg-status-paid-bg text-status-paid" :
    score >= 60 ? "bg-amber-500/10 text-amber-400" :
    "bg-ink-800 text-ink-400";
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${color}`}>
      {score}%
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    suggested: "bg-amber-500/10 text-amber-400",
    auto: "bg-status-paid-bg text-status-paid",
    confirmed: "bg-status-paid-bg text-status-paid",
    rejected: "bg-status-overdue-bg text-status-overdue",
  };
  const labels: Record<string, string> = {
    suggested: "Sugestão",
    auto: "Automático",
    confirmed: "Confirmado",
    rejected: "Rejeitado",
  };
  return (
    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${styles[status] ?? "bg-ink-800 text-ink-400"}`}>
      {labels[status] ?? status}
    </span>
  );
}

export function ConciliationTab({
  initialMatches,
  providers,
}: {
  initialMatches: ConciliationMatchRow[];
  providers: Provider[];
}) {
  const [matches, setMatches] = useState(initialMatches);
  const [selectedProvider, setSelectedProvider] = useState(providers[0]?.id ?? "");
  const [isPending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const handleRunConciliation = () => {
    if (!selectedProvider) return;
    startTransition(async () => {
      const r = await runConciliation(selectedProvider);
      setMsg({ ok: r.ok, text: r.message });
    });
  };

  const handleResolve = (matchId: string, action: "confirm" | "reject") => {
    startTransition(async () => {
      const r = await resolveMatch(matchId, action);
      if (r.ok) {
        setMatches((prev) =>
          prev.map((m) =>
            m.id === matchId
              ? { ...m, status: action === "confirm" ? "confirmed" : "rejected" }
              : m,
          ),
        );
      }
      setMsg({ ok: r.ok, text: r.message });
    });
  };

  const suggested = matches.filter((m) => m.status === "suggested");
  const resolved = matches.filter((m) => m.status !== "suggested");

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div>
          <label className="block text-xs font-medium text-ink-200">Conta bancária</label>
          <select
            value={selectedProvider}
            onChange={(e) => setSelectedProvider(e.target.value)}
            className="mt-1 rounded-md border border-ink-700 bg-ink-950 px-3 py-2 text-sm text-ink-50"
          >
            {providers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label} ({p.provider})
              </option>
            ))}
          </select>
        </div>
        <button
          disabled={isPending || !selectedProvider}
          onClick={handleRunConciliation}
          className="rounded-md bg-gradient-to-b from-amber-300 to-amber-500 px-4 py-2 text-sm font-semibold text-ink-950 glow-amber hover:brightness-105 disabled:opacity-60"
        >
          {isPending ? "Analisando..." : "Analisar conciliação"}
        </button>
      </div>

      {msg && (
        <p className={`text-sm ${msg.ok ? "text-status-paid" : "text-status-overdue"}`}>
          {msg.text}
        </p>
      )}

      {suggested.length > 0 && (
        <div>
          <h3 className="font-display text-sm font-bold text-ink-100">
            Sugestões para revisão ({suggested.length})
          </h3>
          <div className="mt-3 space-y-3">
            {suggested.map((m) => (
              <MatchCard
                key={m.id}
                match={m}
                onResolve={handleResolve}
                isPending={isPending}
              />
            ))}
          </div>
        </div>
      )}

      {suggested.length === 0 && matches.length === 0 && (
        <div className="rounded-md border border-ink-700 bg-ink-800/40 p-6 text-center text-sm text-ink-400">
          Selecione uma conta e clique em &quot;Analisar conciliação&quot; para encontrar
          transações que podem ser pareadas automaticamente.
        </div>
      )}

      {resolved.length > 0 && (
        <div>
          <h3 className="font-display text-sm font-bold text-ink-100">
            Resolvidos ({resolved.length})
          </h3>
          <div className="mt-3 space-y-2">
            {resolved.map((m) => (
              <div key={m.id} className="card-premium flex items-center gap-4 rounded-lg px-4 py-3 opacity-70">
                <ScoreBadge score={m.score} />
                <StatusBadge status={m.status} />
                <span className="text-xs text-ink-300">
                  {m.source.description.slice(0, 40)} ↔ {m.target.description.slice(0, 40)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-md border border-ink-700/60 bg-ink-800/30 p-4 text-xs text-ink-400">
        <strong className="text-ink-200">Como funciona a conciliação:</strong>
        <ul className="mt-2 space-y-1">
          <li>• Score ≥ 85%: pareado automaticamente (valor exato, mesma data, mesmo tipo)</li>
          <li>• Score 60–84%: sugestão para revisão manual</li>
          <li>• Score &lt; 60%: descartado (diferenças significativas)</li>
        </ul>
        <p className="mt-2">
          Fatores: valor (40 pts), data (25 pts), tipo entrada/saída (15 pts),
          similaridade de descrição (20 pts).
        </p>
      </div>
    </div>
  );
}

function MatchCard({
  match,
  onResolve,
  isPending,
}: {
  match: ConciliationMatchRow;
  onResolve: (id: string, action: "confirm" | "reject") => void;
  isPending: boolean;
}) {
  return (
    <div className="card-premium rounded-lg p-4">
      <div className="flex items-center gap-3">
        <ScoreBadge score={match.score} />
        <StatusBadge status={match.status} />
        <div className="ml-auto flex gap-2">
          <button
            disabled={isPending}
            onClick={() => onResolve(match.id, "confirm")}
            className="rounded-md bg-status-paid/15 px-3 py-1 text-xs font-semibold text-status-paid hover:bg-status-paid/25 disabled:opacity-60"
          >
            Confirmar
          </button>
          <button
            disabled={isPending}
            onClick={() => onResolve(match.id, "reject")}
            className="rounded-md bg-status-overdue/15 px-3 py-1 text-xs font-semibold text-status-overdue hover:bg-status-overdue/25 disabled:opacity-60"
          >
            Rejeitar
          </button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-4">
        <TxnSummary label="Extrato / API" txn={match.source} />
        <TxnSummary label="Candidata" txn={match.target} />
      </div>

      {match.factors.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {match.factors.map((f, i) => (
            <span
              key={i}
              className="rounded-full bg-ink-800 px-2 py-0.5 text-[10px] text-ink-300"
              title={f.detail}
            >
              {f.name}: +{f.points}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function TxnSummary({
  label,
  txn,
}: {
  label: string;
  txn: { date: string; description: string; amount: number; type: "entrada" | "saida" };
}) {
  return (
    <div className="rounded-md bg-ink-800/40 px-3 py-2">
      <p className="text-[10px] font-medium text-ink-500">{label}</p>
      <p className="mt-1 text-xs text-ink-200">{txn.description}</p>
      <div className="mt-1 flex items-center gap-3 text-xs">
        <span className="text-ink-400">{formatDateBR(txn.date)}</span>
        <span
          className={`font-semibold ${txn.type === "entrada" ? "text-status-paid" : "text-status-overdue"}`}
        >
          {txn.type === "entrada" ? "+" : "-"} {formatCurrencyBRL(txn.amount)}
        </span>
      </div>
    </div>
  );
}
