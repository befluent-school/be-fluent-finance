import "server-only";
import { sql } from "drizzle-orm";
import type { Tx } from "@/lib/db";

export type DreRow = {
  reference_month: string;
  receita_bruta: number;
  deducoes: number;
  receita_liquida: number;
  custos_diretos: number;
  margem_contribuicao: number;
  desp_marketing: number;
  desp_pessoal: number;
  desp_tecnologia: number;
  desp_servicos: number;
  desp_outros: number;
  total_desp_operacionais: number;
  resultado_operacional: number;
  impostos: number;
  resultado_liquido: number;
};

function toDre(r: Record<string, unknown>): DreRow {
  return {
    reference_month: String(r.reference_month),
    receita_bruta: Number(r.receita_bruta ?? 0),
    deducoes: Number(r.deducoes ?? 0),
    receita_liquida: Number(r.receita_liquida ?? 0),
    custos_diretos: Number(r.custos_diretos ?? 0),
    margem_contribuicao: Number(r.margem_contribuicao ?? 0),
    desp_marketing: Number(r.desp_marketing ?? 0),
    desp_pessoal: Number(r.desp_pessoal ?? 0),
    desp_tecnologia: Number(r.desp_tecnologia ?? 0),
    desp_servicos: Number(r.desp_servicos ?? 0),
    desp_outros: Number(r.desp_outros ?? 0),
    total_desp_operacionais: Number(r.total_desp_operacionais ?? 0),
    resultado_operacional: Number(r.resultado_operacional ?? 0),
    impostos: Number(r.impostos ?? 0),
    resultado_liquido: Number(r.resultado_liquido ?? 0),
  };
}

export async function getDreForYear(tx: Tx, year: string): Promise<DreRow[]> {
  const { rows } = await tx.execute(
    sql`select * from public.v_dre_mensal
        where reference_month >= ${`${year}-01-01`}::date
          and reference_month < ${`${Number(year) + 1}-01-01`}::date
        order by reference_month`
  );
  return (rows as Record<string, unknown>[]).map(toDre);
}

export async function getDreForMonth(tx: Tx, referenceMonth: string): Promise<DreRow | null> {
  const { rows } = await tx.execute(
    sql`select * from public.v_dre_mensal
        where reference_month = ${referenceMonth}::date`
  );
  return rows.length > 0 ? toDre(rows[0] as Record<string, unknown>) : null;
}
