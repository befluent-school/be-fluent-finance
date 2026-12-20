import "server-only";
import { and, eq, isNull, sql, inArray, not } from "drizzle-orm";
import type { Tx } from "@/lib/db";
import { cashTransactions, conciliationMatches } from "@/lib/db/schema";

/**
 * Motor de conciliação com score de confiança.
 *
 * Compara transações importadas (source) com transações candidatas (target)
 * usando múltiplos fatores:
 *   - Valor exato:        +40 pts
 *   - Valor próximo (±1%): +30 pts
 *   - Mesma data:          +25 pts
 *   - Data ±1 dia:         +15 pts
 *   - Data ±2 dias:        +10 pts
 *   - Descrição similar:   +20 pts (por substring match)
 *   - Mesmo tipo:          +15 pts
 *
 * Score ≥ 85 → auto-match (alta confiança)
 * Score 60–84 → sugestão para revisão humana
 * Score < 60  → descartado
 */

export type ConciliationFactor = {
  name: string;
  points: number;
  detail: string;
};

export type ConciliationCandidate = {
  sourceTxnId: string;
  targetTxnId: string;
  score: number;
  factors: ConciliationFactor[];
};

type TxnRow = {
  id: string;
  date: string;
  description: string;
  amount: number;
  type: "entrada" | "saida";
  source: string;
};

function daysDiff(a: string, b: string): number {
  const da = new Date(`${a}T00:00:00Z`);
  const db = new Date(`${b}T00:00:00Z`);
  return Math.abs(Math.round((da.getTime() - db.getTime()) / 86_400_000));
}

function normalizeDesc(d: string): string {
  return d
    .toLowerCase()
    .replace(/[^a-záàâãéèêíïóôõúç0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function descriptionSimilarity(a: string, b: string): number {
  const na = normalizeDesc(a);
  const nb = normalizeDesc(b);
  if (na === nb) return 1;
  if (na.includes(nb) || nb.includes(na)) return 0.8;
  const wordsA = new Set(na.split(" ").filter((w) => w.length > 2));
  const wordsB = new Set(nb.split(" ").filter((w) => w.length > 2));
  if (wordsA.size === 0 || wordsB.size === 0) return 0;
  let common = 0;
  for (const w of wordsA) {
    if (wordsB.has(w)) common++;
  }
  return common / Math.max(wordsA.size, wordsB.size);
}

function scoreMatch(source: TxnRow, target: TxnRow): ConciliationCandidate | null {
  const factors: ConciliationFactor[] = [];
  let score = 0;

  const amountDiff = Math.abs(source.amount - target.amount);
  const amountPct = source.amount > 0 ? amountDiff / source.amount : 1;
  if (amountDiff < 0.01) {
    factors.push({ name: "valor_exato", points: 40, detail: "Valor idêntico" });
    score += 40;
  } else if (amountPct <= 0.01) {
    factors.push({ name: "valor_proximo", points: 30, detail: `Diferença de ${(amountPct * 100).toFixed(2)}%` });
    score += 30;
  } else {
    return null;
  }

  const dd = daysDiff(source.date, target.date);
  if (dd === 0) {
    factors.push({ name: "mesma_data", points: 25, detail: "Mesma data" });
    score += 25;
  } else if (dd === 1) {
    factors.push({ name: "data_1d", points: 15, detail: "±1 dia" });
    score += 15;
  } else if (dd === 2) {
    factors.push({ name: "data_2d", points: 10, detail: "±2 dias" });
    score += 10;
  } else {
    return null;
  }

  if (source.type === target.type) {
    factors.push({ name: "mesmo_tipo", points: 15, detail: "Mesmo tipo (entrada/saída)" });
    score += 15;
  }

  const descSim = descriptionSimilarity(source.description, target.description);
  if (descSim >= 0.5) {
    const pts = Math.round(descSim * 20);
    factors.push({ name: "descricao_similar", points: pts, detail: `Similaridade: ${(descSim * 100).toFixed(0)}%` });
    score += pts;
  }

  if (score < 60) return null;

  return {
    sourceTxnId: source.id,
    targetTxnId: target.id,
    score: Math.min(100, score),
    factors,
  };
}

/**
 * Busca transações não conciliadas de uma conta bancária e gera sugestões
 * de match com transações de outras fontes (manuais, cobranças, outras contas).
 */
export async function generateConciliationSuggestions(
  tx: Tx,
  bankProviderId: string,
): Promise<{ created: number; autoMatched: number }> {
  const sourceTxns = await tx
    .select({
      id: cashTransactions.id,
      date: cashTransactions.date,
      description: cashTransactions.description,
      amount: cashTransactions.amount,
      type: cashTransactions.type,
      source: cashTransactions.source,
    })
    .from(cashTransactions)
    .where(
      and(
        eq(cashTransactions.bankProviderId, bankProviderId),
        isNull(cashTransactions.categoryId),
        not(inArray(cashTransactions.source, ["opening"])),
      ),
    );

  if (sourceTxns.length === 0) return { created: 0, autoMatched: 0 };

  const dateMin = sourceTxns.reduce((m, t) => (t.date < m ? t.date : m), sourceTxns[0]!.date);
  const dateMax = sourceTxns.reduce((m, t) => (t.date > m ? t.date : m), sourceTxns[0]!.date);

  const targetTxns = await tx
    .select({
      id: cashTransactions.id,
      date: cashTransactions.date,
      description: cashTransactions.description,
      amount: cashTransactions.amount,
      type: cashTransactions.type,
      source: cashTransactions.source,
    })
    .from(cashTransactions)
    .where(
      and(
        sql`${cashTransactions.bankProviderId} IS DISTINCT FROM ${bankProviderId}`,
        sql`${cashTransactions.date} >= ${dateMin}::date - 2`,
        sql`${cashTransactions.date} <= ${dateMax}::date + 2`,
        not(inArray(cashTransactions.source, ["opening"])),
      ),
    );

  if (targetTxns.length === 0) return { created: 0, autoMatched: 0 };

  const existingMatches = await tx
    .select({ sourceTxnId: conciliationMatches.sourceTxnId, targetTxnId: conciliationMatches.targetTxnId })
    .from(conciliationMatches)
    .where(
      inArray(
        conciliationMatches.sourceTxnId,
        sourceTxns.map((t) => t.id),
      ),
    );

  const existingSet = new Set(existingMatches.map((m) => `${m.sourceTxnId}|${m.targetTxnId}`));

  const candidates: ConciliationCandidate[] = [];
  for (const src of sourceTxns) {
    for (const tgt of targetTxns) {
      if (src.id === tgt.id) continue;
      if (existingSet.has(`${src.id}|${tgt.id}`)) continue;
      const c = scoreMatch(src, tgt);
      if (c) candidates.push(c);
    }
  }

  candidates.sort((a, b) => b.score - a.score);

  const usedSources = new Set<string>();
  const usedTargets = new Set<string>();
  const best: ConciliationCandidate[] = [];

  for (const c of candidates) {
    if (usedSources.has(c.sourceTxnId) || usedTargets.has(c.targetTxnId)) continue;
    best.push(c);
    usedSources.add(c.sourceTxnId);
    usedTargets.add(c.targetTxnId);
  }

  if (best.length === 0) return { created: 0, autoMatched: 0 };

  let autoMatched = 0;
  const rows = best.map((c) => {
    const isAuto = c.score >= 85;
    if (isAuto) autoMatched++;
    return {
      sourceTxnId: c.sourceTxnId,
      targetTxnId: c.targetTxnId,
      score: c.score,
      factors: c.factors,
      status: isAuto ? ("auto" as const) : ("suggested" as const),
    };
  });

  await tx
    .insert(conciliationMatches)
    .values(rows)
    .onConflictDoNothing();

  return { created: best.length, autoMatched };
}

/**
 * Confirma ou rejeita uma sugestão de conciliação.
 */
export async function resolveConciliationMatch(
  tx: Tx,
  matchId: string,
  action: "confirm" | "reject",
  userId: string,
): Promise<void> {
  await tx
    .update(conciliationMatches)
    .set({
      status: action === "confirm" ? "confirmed" : "rejected",
      confirmedBy: userId,
      confirmedAt: sql`now()`,
    })
    .where(eq(conciliationMatches.id, matchId));
}
