"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";
import { and, eq, desc, inArray, sql } from "drizzle-orm";
import { withUser } from "@/lib/db";
import { conciliationMatches, cashTransactions, costCategories, bankProviders } from "@/lib/db/schema";
import { logDbError } from "@/lib/db/errors";
import { FORBIDDEN_MESSAGE, getActionUser } from "@/lib/auth/session";
import { Policies } from "@/lib/auth/policies";
import { generateConciliationSuggestions, resolveConciliationMatch } from "@/lib/bank/conciliation";

const POLICY = Policies.ownerOrSocio;

export type ConciliationMatchRow = {
  id: string;
  score: number;
  status: string;
  factors: Array<{ name: string; points: number; detail: string }>;
  source: {
    id: string;
    date: string;
    description: string;
    amount: number;
    type: "entrada" | "saida";
  };
  target: {
    id: string;
    date: string;
    description: string;
    amount: number;
    type: "entrada" | "saida";
  };
};

export async function listConciliationMatches(
  status: "suggested" | "confirmed" | "rejected" | "auto" | "all" = "suggested",
): Promise<ConciliationMatchRow[]> {
  const user = await getActionUser(POLICY);
  if (!user) return [];

  try {
    return await withUser(user.id, async (tx) => {
      const srcTxn = tx.$with("src_txn").as(
        tx.select({
          id: cashTransactions.id,
          date: cashTransactions.date,
          description: cashTransactions.description,
          amount: cashTransactions.amount,
          type: cashTransactions.type,
        }).from(cashTransactions),
      );

      const conditions = status === "all"
        ? []
        : [eq(conciliationMatches.status, status)];

      const rows = await tx
        .select({
          id: conciliationMatches.id,
          score: conciliationMatches.score,
          status: conciliationMatches.status,
          factors: conciliationMatches.factors,
          sourceTxnId: conciliationMatches.sourceTxnId,
          targetTxnId: conciliationMatches.targetTxnId,
        })
        .from(conciliationMatches)
        .where(and(...conditions))
        .orderBy(desc(conciliationMatches.score))
        .limit(100);

      if (rows.length === 0) return [];

      const allTxnIds = [...new Set(rows.flatMap((r) => [r.sourceTxnId, r.targetTxnId]))];
      const txns = await tx
        .select({
          id: cashTransactions.id,
          date: cashTransactions.date,
          description: cashTransactions.description,
          amount: cashTransactions.amount,
          type: cashTransactions.type,
        })
        .from(cashTransactions)
        .where(inArray(cashTransactions.id, allTxnIds));

      const txnMap = new Map(txns.map((t) => [t.id, t]));

      const result: ConciliationMatchRow[] = [];
      for (const r of rows) {
        const src = txnMap.get(r.sourceTxnId);
        const tgt = txnMap.get(r.targetTxnId);
        if (!src || !tgt) continue;
        result.push({
          id: r.id,
          score: r.score,
          status: r.status as ConciliationMatchRow["status"],
          factors: (r.factors ?? []) as ConciliationMatchRow["factors"],
          source: src,
          target: tgt,
        });
      }
      return result;
    });
  } catch (err) {
    logDbError("listConciliationMatches", err);
    return [];
  }
}

export async function runConciliation(
  bankProviderId: string,
): Promise<{ ok: boolean; message: string }> {
  const user = await getActionUser(POLICY);
  if (!user) return { ok: false, message: FORBIDDEN_MESSAGE };
  if (!z.string().uuid().safeParse(bankProviderId).success) {
    return { ok: false, message: "Provider inválido." };
  }

  try {
    const result = await withUser(user.id, (tx) =>
      generateConciliationSuggestions(tx, bankProviderId),
    );

    revalidatePath("/banco/conciliacao");
    return {
      ok: true,
      message: `Conciliação: ${result.created} match(es) encontrado(s), ${result.autoMatched} automático(s).`,
    };
  } catch (err) {
    logDbError("runConciliation", err);
    return { ok: false, message: "Erro ao executar conciliação." };
  }
}

export async function resolveMatch(
  matchId: string,
  action: "confirm" | "reject",
): Promise<{ ok: boolean; message: string }> {
  const user = await getActionUser(POLICY);
  if (!user) return { ok: false, message: FORBIDDEN_MESSAGE };
  if (!z.string().uuid().safeParse(matchId).success) {
    return { ok: false, message: "Match inválido." };
  }

  try {
    await withUser(user.id, (tx) =>
      resolveConciliationMatch(tx, matchId, action, user.id),
    );
    revalidatePath("/banco/conciliacao");
    return { ok: true, message: action === "confirm" ? "Match confirmado." : "Match rejeitado." };
  } catch (err) {
    logDbError("resolveMatch", err);
    return { ok: false, message: "Erro ao resolver match." };
  }
}

export async function listProvidersForConciliation(): Promise<
  Array<{ id: string; label: string; provider: string }>
> {
  const user = await getActionUser(POLICY);
  if (!user) return [];

  try {
    return await withUser(user.id, (tx) =>
      tx
        .select({ id: bankProviders.id, label: bankProviders.label, provider: bankProviders.provider })
        .from(bankProviders)
        .where(eq(bankProviders.active, true)),
    );
  } catch {
    return [];
  }
}
