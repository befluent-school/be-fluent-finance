import { todayBR } from "@/lib/dates";
import Link from "next/link";
import { formatCurrencyBRL } from "@shared/finance";
import { requireUser } from "@/lib/auth/session";
import { Policies } from "@/lib/auth/policies";
import { withUser, sequential } from "@/lib/db";
import { getDreForYear, type DreRow } from "@/lib/queries/dre";
import { monthlyClosings } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export const metadata = { title: "DRE Gerencial | Be Fluent Financeiro" };

const MONTH_LABELS = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

function MoneyCell({ value, tone }: { value: number; tone?: "positive" | "negative" | "neutral" }) {
  const color =
    tone === "positive" ? "text-status-paid"
    : tone === "negative" ? "text-status-overdue"
    : "text-ink-50";
  return (
    <td className={`font-tabular whitespace-nowrap px-3 py-2 text-right ${color}`}>
      {formatCurrencyBRL(value)}
    </td>
  );
}

function SummaryCell({ value }: { value: number }) {
  return <MoneyCell value={value} tone={value >= 0 ? "positive" : "negative"} />;
}

function dreTotal(rows: DreRow[]): DreRow {
  return rows.reduce(
    (acc, r) => ({
      ...acc,
      receita_bruta: acc.receita_bruta + r.receita_bruta,
      deducoes: acc.deducoes + r.deducoes,
      receita_liquida: acc.receita_liquida + r.receita_liquida,
      custos_diretos: acc.custos_diretos + r.custos_diretos,
      margem_contribuicao: acc.margem_contribuicao + r.margem_contribuicao,
      desp_marketing: acc.desp_marketing + r.desp_marketing,
      desp_pessoal: acc.desp_pessoal + r.desp_pessoal,
      desp_tecnologia: acc.desp_tecnologia + r.desp_tecnologia,
      desp_servicos: acc.desp_servicos + r.desp_servicos,
      desp_outros: acc.desp_outros + r.desp_outros,
      total_desp_operacionais: acc.total_desp_operacionais + r.total_desp_operacionais,
      resultado_operacional: acc.resultado_operacional + r.resultado_operacional,
      impostos: acc.impostos + r.impostos,
      resultado_liquido: acc.resultado_liquido + r.resultado_liquido,
    }),
    {
      reference_month: "total",
      receita_bruta: 0, deducoes: 0, receita_liquida: 0, custos_diretos: 0,
      margem_contribuicao: 0, desp_marketing: 0, desp_pessoal: 0, desp_tecnologia: 0,
      desp_servicos: 0, desp_outros: 0, total_desp_operacionais: 0,
      resultado_operacional: 0, impostos: 0, resultado_liquido: 0,
    } as DreRow,
  );
}

export default async function DrePage({
  searchParams,
}: {
  searchParams: Promise<{ ano?: string }>;
}) {
  const { ano } = await searchParams;
  const currentYear = todayBR().slice(0, 4);
  const selectedYear = ano && /^\d{4}$/.test(ano) ? ano : currentYear;

  const user = await requireUser();
  if (!Policies.viewNetProfit.check(user)) {
    return (
      <div className="rounded-md border border-ink-700 bg-ink-800/40 p-6 text-sm text-ink-300">
        Esta área é restrita a sócios. Fale com o administrador.
      </div>
    );
  }

  const { dreRows, closedMonths } = await withUser(user.id, async (tx) => {
    const [dreRows, closedRows] = await sequential([
      () => getDreForYear(tx, selectedYear),
      () => tx.select({ referenceMonth: monthlyClosings.referenceMonth }).from(monthlyClosings),
    ]);
    return {
      dreRows,
      closedMonths: new Set(closedRows.map((r) => r.referenceMonth)),
    };
  });

  const allMonths = Array.from({ length: 12 }, (_, i) =>
    `${selectedYear}-${String(i + 1).padStart(2, "0")}`
  );
  const monthData = allMonths.map((m) =>
    dreRows.find((r) => r.reference_month.startsWith(m)) ?? {
      reference_month: `${m}-01`, receita_bruta: 0, deducoes: 0, receita_liquida: 0,
      custos_diretos: 0, margem_contribuicao: 0, desp_marketing: 0, desp_pessoal: 0,
      desp_tecnologia: 0, desp_servicos: 0, desp_outros: 0, total_desp_operacionais: 0,
      resultado_operacional: 0, impostos: 0, resultado_liquido: 0,
    } as DreRow,
  );
  const total = dreTotal(monthData);

  type LineSpec = { label: string; key: keyof DreRow; tone?: "positive" | "negative" | "neutral"; bold?: boolean; indent?: boolean; separator?: boolean };
  const lines: LineSpec[] = [
    { label: "Receita Bruta", key: "receita_bruta", tone: "positive", bold: true },
    { label: "(-) Deduções e Taxas", key: "deducoes", tone: "negative", indent: true },
    { label: "= Receita Líquida", key: "receita_liquida", bold: true, separator: true },
    { label: "(-) Custos Diretos (Professores)", key: "custos_diretos", tone: "negative", indent: true },
    { label: "= Margem de Contribuição", key: "margem_contribuicao", bold: true, separator: true },
    { label: "(-) Marketing e Vendas", key: "desp_marketing", tone: "negative", indent: true },
    { label: "(-) Pessoal Administrativo", key: "desp_pessoal", tone: "negative", indent: true },
    { label: "(-) Tecnologia", key: "desp_tecnologia", tone: "negative", indent: true },
    { label: "(-) Serviços Profissionais", key: "desp_servicos", tone: "negative", indent: true },
    { label: "(-) Outros Custos", key: "desp_outros", tone: "negative", indent: true },
    { label: "= Resultado Operacional (EBITDA)", key: "resultado_operacional", bold: true, separator: true },
    { label: "(-) Impostos (Simples)", key: "impostos", tone: "negative", indent: true },
    { label: "= Resultado Líquido", key: "resultado_liquido", bold: true, separator: true },
  ];

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-ink-50">DRE Gerencial</h1>
          <p className="text-sm text-ink-300">
            Demonstração do Resultado do Exercício por competência (regime de caixa)
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href={`/dre?ano=${Number(selectedYear) - 1}`}
            className="rounded-md px-2 py-1 text-sm text-ink-300 hover:bg-white/[0.05] hover:text-ink-50"
          >
            ‹
          </Link>
          <p className="text-sm text-ink-300">{selectedYear}</p>
          <Link
            href={`/dre?ano=${Number(selectedYear) + 1}`}
            className="rounded-md px-2 py-1 text-sm text-ink-300 hover:bg-white/[0.05] hover:text-ink-50"
          >
            ›
          </Link>
        </div>
      </div>

      <div className="mt-4 rounded-md border border-amber-500/20 bg-amber-500/[0.06] px-4 py-3 text-xs text-ink-300">
        A DRE é calculada em tempo real a partir do fluxo de caixa categorizado.
        Lançamentos sem categoria ou com categoria errada distorcem os valores.
        Meses com o cadeado (🔒) já foram conferidos e fechados.
      </div>

      {/* KPIs resumo do ano */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="rounded-md border border-ink-700 bg-status-paid-bg p-4">
          <p className="text-xs font-semibold uppercase text-ink-300">Receita Líquida</p>
          <p className="font-display font-tabular mt-1 text-xl font-bold text-status-paid">
            {formatCurrencyBRL(total.receita_liquida)}
          </p>
        </div>
        <div className="rounded-md border border-ink-700 bg-ink-800/40 p-4">
          <p className="text-xs font-semibold uppercase text-ink-300">Margem de Contribuição</p>
          <p className="font-display font-tabular mt-1 text-xl font-bold text-ink-50">
            {formatCurrencyBRL(total.margem_contribuicao)}
          </p>
          {total.receita_bruta > 0 && (
            <p className="mt-0.5 text-xs text-ink-500">
              {((total.margem_contribuicao / total.receita_bruta) * 100).toFixed(1)}% da receita bruta
            </p>
          )}
        </div>
        <div className="rounded-md border border-ink-700 bg-ink-800/40 p-4">
          <p className="text-xs font-semibold uppercase text-ink-300">EBITDA</p>
          <p className={`font-display font-tabular mt-1 text-xl font-bold ${total.resultado_operacional >= 0 ? "text-status-paid" : "text-status-overdue"}`}>
            {formatCurrencyBRL(total.resultado_operacional)}
          </p>
          {total.receita_bruta > 0 && (
            <p className="mt-0.5 text-xs text-ink-500">
              {((total.resultado_operacional / total.receita_bruta) * 100).toFixed(1)}% da receita bruta
            </p>
          )}
        </div>
        <div className={`rounded-md border p-4 ${total.resultado_liquido >= 0 ? "border-status-paid/30 bg-status-paid-bg" : "border-status-overdue/30 bg-status-overdue-bg"}`}>
          <p className="text-xs font-semibold uppercase text-ink-300">Resultado Líquido</p>
          <p className={`font-display font-tabular mt-1 text-xl font-bold ${total.resultado_liquido >= 0 ? "text-status-paid" : "text-status-overdue"}`}>
            {formatCurrencyBRL(total.resultado_liquido)}
          </p>
          {total.receita_bruta > 0 && (
            <p className="mt-0.5 text-xs text-ink-500">
              {((total.resultado_liquido / total.receita_bruta) * 100).toFixed(1)}% da receita bruta
            </p>
          )}
        </div>
      </div>

      {/* Tabela DRE mês a mês */}
      <div className="mt-8 card-premium overflow-x-auto rounded-xl">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-ink-700 bg-white/[0.03]">
              <th className="sticky left-0 bg-inherit px-4 py-3 text-left text-xs font-medium text-ink-300">
                Conta
              </th>
              {allMonths.map((m, i) => (
                <th key={m} className="whitespace-nowrap px-3 py-3 text-right text-xs font-medium text-ink-300">
                  {MONTH_LABELS[i].slice(0, 3)}
                  {closedMonths.has(`${m}-01`) && " 🔒"}
                </th>
              ))}
              <th className="whitespace-nowrap px-3 py-3 text-right text-xs font-bold text-ink-50">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line) => (
              <tr
                key={line.key}
                className={`${line.separator ? "border-t border-ink-700" : ""} ${line.bold ? "bg-white/[0.02]" : ""} hover:bg-white/[0.03]`}
              >
                <td className={`sticky left-0 bg-inherit px-4 py-2 text-xs ${line.bold ? "font-bold text-ink-50" : "text-ink-300"} ${line.indent ? "pl-8" : ""}`}>
                  {line.label}
                </td>
                {monthData.map((md, i) => (
                  <MoneyCell
                    key={allMonths[i]}
                    value={md[line.key] as number}
                    tone={line.tone}
                  />
                ))}
                <td className={`font-tabular whitespace-nowrap px-3 py-2 text-right font-bold ${
                  line.tone === "negative" ? "text-status-overdue"
                  : line.tone === "positive" ? "text-status-paid"
                  : (total[line.key] as number) >= 0 ? "text-status-paid" : "text-status-overdue"
                }`}>
                  {formatCurrencyBRL(total[line.key] as number)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Margem % por mês */}
      <h2 className="mt-8 text-lg font-semibold text-ink-50">Margem líquida por mês</h2>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {monthData.map((md, i) => {
          const margin = md.receita_bruta > 0
            ? (md.resultado_liquido / md.receita_bruta) * 100
            : 0;
          return (
            <div
              key={allMonths[i]}
              className="card-premium rounded-lg p-3 text-center"
            >
              <p className="text-xs text-ink-300">{MONTH_LABELS[i].slice(0, 3)}</p>
              <p className={`font-tabular mt-1 text-lg font-bold ${margin >= 0 ? "text-status-paid" : "text-status-overdue"}`}>
                {md.receita_bruta > 0 ? `${margin.toFixed(1)}%` : "—"}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
