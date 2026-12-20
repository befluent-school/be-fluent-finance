"use client";

import { useState, useTransition } from "react";
import { batchCategorize } from "@/app/actions/categorize";
import { formatCurrencyBRL } from "@shared/finance";

type Transaction = {
  id: string;
  date: string;
  description: string;
  amount: number;
  type: "entrada" | "saida";
  source: string;
};

type Category = {
  id: string;
  name: string;
  accountGroup: string;
};

const GROUP_LABELS: Record<string, string> = {
  receita_bruta: "Receita",
  deducao: "Dedução / Taxa",
  custo_direto: "Custo Direto",
  desp_marketing: "Marketing",
  desp_pessoal: "Pessoal",
  desp_tecnologia: "Tecnologia",
  desp_servicos: "Serviços",
  desp_outros: "Outros",
  imposto: "Imposto",
  controle: "Controle",
};

const SOURCE_LABEL: Record<string, string> = {
  manual: "Manual",
  manual_import: "Extrato",
  opening: "Saldo inicial",
  asaas: "ASAAS",
  inter: "Inter PJ",
  api_sync: "Banco",
};

export function CategorizeBatch({
  transactions,
  categories,
}: {
  transactions: Transaction[];
  categories: Category[];
}) {
  const [selections, setSelections] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  const grouped = categories.reduce<Record<string, Category[]>>((acc, c) => {
    const g = c.accountGroup || "desp_outros";
    (acc[g] ??= []).push(c);
    return acc;
  }, {});

  const selectedCount = Object.keys(selections).length;

  function handleSubmit() {
    const formData = new FormData();
    for (const [txId, catId] of Object.entries(selections)) {
      formData.append("entry", `${txId}|${catId}`);
    }
    startTransition(async () => {
      const result = await batchCategorize(formData);
      if ("error" in result && result.error) {
        setMessage({ type: "error", text: result.error as string });
      } else {
        setMessage({ type: "ok", text: `${result.updated} lançamento(s) categorizado(s).` });
        setSelections({});
      }
    });
  }

  return (
    <div className="space-y-4">
      {message && (
        <div className={`rounded-lg px-4 py-3 text-sm font-medium ${
          message.type === "ok" ? "bg-status-paid-bg text-status-paid" : "bg-status-overdue-bg text-status-overdue"
        }`}>
          {message.text}
          <button onClick={() => setMessage(null)} className="ml-3 opacity-60 hover:opacity-100">&times;</button>
        </div>
      )}

      <div className="flex items-center justify-between">
        <p className="text-sm text-ink-300">
          {selectedCount} de {transactions.length} selecionado(s)
        </p>
        <button
          onClick={handleSubmit}
          disabled={isPending || selectedCount === 0}
          className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-ink-950 transition hover:bg-amber-400 disabled:opacity-50"
        >
          {isPending ? "Salvando..." : `Categorizar ${selectedCount} lançamento(s)`}
        </button>
      </div>

      <div className="card-premium overflow-x-auto rounded-xl">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-ink-700 bg-white/[0.03] text-left text-xs text-ink-300">
              <th className="px-4 py-3 font-medium">Data</th>
              <th className="px-4 py-3 font-medium">Descrição</th>
              <th className="px-4 py-3 font-medium">Origem</th>
              <th className="px-4 py-3 font-medium">Valor</th>
              <th className="px-4 py-3 font-medium">Categoria</th>
            </tr>
          </thead>
          <tbody>
            {transactions.map((t) => (
              <tr key={t.id} className="border-b border-ink-700/70 last:border-0 hover:bg-white/[0.03]">
                <td className="font-tabular whitespace-nowrap px-4 py-3">
                  {new Date(t.date + "T00:00:00").toLocaleDateString("pt-BR")}
                </td>
                <td className="px-4 py-3 text-ink-50">{t.description}</td>
                <td className="px-4 py-3 text-xs text-ink-500">{SOURCE_LABEL[t.source] ?? t.source}</td>
                <td className={`font-tabular whitespace-nowrap px-4 py-3 font-medium ${
                  t.type === "entrada" ? "text-status-paid" : "text-status-overdue"
                }`}>
                  {t.type === "entrada" ? "+" : "-"} {formatCurrencyBRL(t.amount)}
                </td>
                <td className="px-4 py-3">
                  <select
                    value={selections[t.id] ?? ""}
                    onChange={(e) => {
                      const v = e.target.value;
                      setSelections((prev) => {
                        if (!v) {
                          const { [t.id]: _, ...rest } = prev;
                          return rest;
                        }
                        return { ...prev, [t.id]: v };
                      });
                    }}
                    className="w-full min-w-[200px] rounded-lg border border-ink-700 bg-ink-900 px-3 py-1.5 text-sm text-ink-50 focus:border-amber-500 focus:outline-none"
                  >
                    <option value="">— Selecionar —</option>
                    {Object.entries(grouped).map(([group, cats]) => (
                      <optgroup key={group} label={GROUP_LABELS[group] ?? group}>
                        {cats.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
