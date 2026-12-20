"use server";

import { revalidatePath } from "next/cache";
import { eq, isNull, sql } from "drizzle-orm";
import { getActionUser } from "@/lib/auth/session";
import { Policies } from "@/lib/auth/policies";
import { withUser } from "@/lib/db";
import { cashTransactions } from "@/lib/db/schema";

export async function batchCategorize(formData: FormData) {
  const actor = await getActionUser(Policies.manageCash);
  if (!actor) return { error: "Sem permissão." };

  const entries = formData.getAll("entry");
  let updated = 0;

  await withUser(actor.id, async (tx) => {
    for (const entry of entries) {
      const [txId, categoryId] = String(entry).split("|");
      if (!txId || !categoryId) continue;
      await tx
        .update(cashTransactions)
        .set({ categoryId })
        .where(eq(cashTransactions.id, txId));
      updated++;
    }
  });

  revalidatePath("/categorizar");
  revalidatePath("/fluxo-de-caixa");
  revalidatePath("/dre");
  return { success: true, updated };
}

export async function getUncategorizedCount() {
  const actor = await getActionUser(Policies.manageCash);
  if (!actor) return 0;

  const result = await withUser(actor.id, async (tx) => {
    const [row] = await tx
      .select({ count: sql<number>`count(*)`.mapWith(Number) })
      .from(cashTransactions)
      .where(isNull(cashTransactions.categoryId));
    return row?.count ?? 0;
  });

  return result;
}
