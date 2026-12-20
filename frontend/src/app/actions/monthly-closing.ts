"use server";

import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { getActionUser } from "@/lib/auth/session";
import { Policies } from "@/lib/auth/policies";
import { withUser } from "@/lib/db";
import { monthlyClosings } from "@/lib/db/schema";
import { getDreForMonth } from "@/lib/queries/dre";

export async function closeMonth(formData: FormData) {
  const actor = await getActionUser(Policies.manageFinance);
  if (!actor) return { error: "Sem permissão." };

  const referenceMonth = formData.get("referenceMonth") as string;
  if (!referenceMonth) return { error: "Mês não informado." };

  const result = await withUser(actor.id, async (tx) => {
    const existing = await tx
      .select({ id: monthlyClosings.id })
      .from(monthlyClosings)
      .where(eq(monthlyClosings.referenceMonth, referenceMonth));
    if (existing.length > 0) return { error: "Mês já fechado." };

    const dre = await getDreForMonth(tx, referenceMonth);

    await tx.insert(monthlyClosings).values({
      referenceMonth,
      closedBy: actor.id,
      revenueSnapshot: dre?.receita_bruta ?? 0,
      expensesSnapshot: dre
        ? dre.deducoes + dre.custos_diretos + dre.total_desp_operacionais + dre.impostos
        : 0,
      netResultSnapshot: dre?.resultado_liquido ?? 0,
    });

    return { success: true };
  });

  if ("error" in result) return result;
  revalidatePath("/dre");
  return { success: true };
}

export async function reopenMonth(formData: FormData) {
  const actor = await getActionUser(Policies.manageFinance);
  if (!actor) return { error: "Sem permissão." };

  const referenceMonth = formData.get("referenceMonth") as string;
  if (!referenceMonth) return { error: "Mês não informado." };

  await withUser(actor.id, async (tx) => {
    await tx
      .delete(monthlyClosings)
      .where(eq(monthlyClosings.referenceMonth, referenceMonth));
  });

  revalidatePath("/dre");
  return { success: true };
}
