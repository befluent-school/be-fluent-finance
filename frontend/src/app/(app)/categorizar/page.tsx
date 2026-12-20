import { asc, eq, isNull } from "drizzle-orm";
import { requireUser } from "@/lib/auth/session";
import { Policies } from "@/lib/auth/policies";
import { withUser } from "@/lib/db";
import { cashTransactions, costCategories } from "@/lib/db/schema";
import { CategorizeBatch } from "./categorize-batch";

export const metadata = { title: "Categorizar Lançamentos | Be Fluent Financeiro" };

export default async function CategorizarPage() {
  const user = await requireUser(Policies.manageCash);

  const { uncategorized, categories } = await withUser(user.id, async (tx) => {
    const uncategorized = await tx
      .select({
        id: cashTransactions.id,
        date: cashTransactions.date,
        description: cashTransactions.description,
        amount: cashTransactions.amount,
        type: cashTransactions.type,
        source: cashTransactions.source,
      })
      .from(cashTransactions)
      .where(isNull(cashTransactions.categoryId))
      .orderBy(asc(cashTransactions.date));

    const categories = await tx
      .select({
        id: costCategories.id,
        name: costCategories.name,
        accountGroup: costCategories.accountGroup,
      })
      .from(costCategories)
      .where(eq(costCategories.active, true))
      .orderBy(costCategories.sortOrder, asc(costCategories.name));

    return { uncategorized, categories };
  });

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-display text-xl font-bold text-ink-50">Categorizar lançamentos</h1>
        <p className="text-sm text-ink-300">
          {uncategorized.length === 0
            ? "Todos os lançamentos estão categorizados."
            : `${uncategorized.length} lançamento(s) sem categoria — a DRE e o resumo por categoria ficam incompletos até categorizar.`}
        </p>
      </div>

      {uncategorized.length > 0 && (
        <CategorizeBatch
          transactions={uncategorized.map((t) => ({
            ...t,
            amount: Number(t.amount),
            date: String(t.date),
          }))}
          categories={categories.map((c) => ({
            ...c,
            accountGroup: c.accountGroup ?? "desp_outros",
          }))}
        />
      )}

      {uncategorized.length === 0 && (
        <div className="card-premium rounded-xl p-8 text-center text-ink-500">
          Nenhum lançamento pendente de categorização.
        </div>
      )}
    </div>
  );
}
