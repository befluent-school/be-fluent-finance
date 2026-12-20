"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";
import { and, eq, desc } from "drizzle-orm";
import { withUser } from "@/lib/db";
import { openFinanceConsents, bankProviders } from "@/lib/db/schema";
import { logDbError } from "@/lib/db/errors";
import { FORBIDDEN_MESSAGE, getActionUser } from "@/lib/auth/session";
import { Policies } from "@/lib/auth/policies";

const POLICY = Policies.manageFinance;

export type ConsentInfo = {
  id: string;
  bankProviderId: string;
  providerLabel: string;
  aggregator: string;
  status: string;
  scopes: string[];
  consentedAt: string | null;
  expiresAt: string | null;
  lastError: string | null;
  createdAt: string;
};

export async function listConsents(): Promise<ConsentInfo[]> {
  const user = await getActionUser(Policies.ownerOrSocio);
  if (!user) return [];

  try {
    return await withUser(user.id, async (tx) => {
      const rows = await tx
        .select({
          id: openFinanceConsents.id,
          bankProviderId: openFinanceConsents.bankProviderId,
          providerLabel: bankProviders.label,
          aggregator: openFinanceConsents.aggregator,
          status: openFinanceConsents.status,
          scopes: openFinanceConsents.scopes,
          consentedAt: openFinanceConsents.consentedAt,
          expiresAt: openFinanceConsents.expiresAt,
          lastError: openFinanceConsents.lastError,
          createdAt: openFinanceConsents.createdAt,
        })
        .from(openFinanceConsents)
        .innerJoin(bankProviders, eq(bankProviders.id, openFinanceConsents.bankProviderId))
        .orderBy(desc(openFinanceConsents.createdAt));

      return rows.map((r) => ({
        ...r,
        consentedAt: r.consentedAt ? String(r.consentedAt) : null,
        expiresAt: r.expiresAt ? String(r.expiresAt) : null,
        createdAt: String(r.createdAt),
        scopes: r.scopes ?? [],
      }));
    });
  } catch (err) {
    logDbError("listConsents", err);
    return [];
  }
}

/**
 * Registra consentimento para API direta (sem agregador).
 * Quando um agregador for ativado no futuro, este fluxo redireciona
 * para a URL de consentimento do agregador.
 */
export async function createDirectApiConsent(
  bankProviderId: string,
): Promise<{ ok: boolean; message: string }> {
  const user = await getActionUser(POLICY);
  if (!user) return { ok: false, message: FORBIDDEN_MESSAGE };
  if (!z.string().uuid().safeParse(bankProviderId).success) {
    return { ok: false, message: "Provider inválido." };
  }

  try {
    await withUser(user.id, async (tx) => {
      const [provider] = await tx
        .select({ id: bankProviders.id, label: bankProviders.label })
        .from(bankProviders)
        .where(eq(bankProviders.id, bankProviderId));
      if (!provider) throw new Error("Provider não encontrado.");

      await tx.insert(openFinanceConsents).values({
        bankProviderId,
        aggregator: "direct_api",
        status: "active",
        scopes: ["ACCOUNTS_READ", "TRANSACTIONS_READ", "BALANCES_READ"],
        consentedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 365 * 86_400_000).toISOString(),
      });
    });

    revalidatePath("/banco/conexoes");
    return { ok: true, message: "Consentimento de API direta registrado." };
  } catch (err) {
    logDbError("createDirectApiConsent", err);
    return { ok: false, message: "Erro ao registrar consentimento." };
  }
}

export async function revokeConsent(
  consentId: string,
): Promise<{ ok: boolean; message: string }> {
  const user = await getActionUser(POLICY);
  if (!user) return { ok: false, message: FORBIDDEN_MESSAGE };
  if (!z.string().uuid().safeParse(consentId).success) {
    return { ok: false, message: "Consentimento inválido." };
  }

  try {
    await withUser(user.id, (tx) =>
      tx
        .update(openFinanceConsents)
        .set({
          status: "revoked",
          revokedAt: new Date().toISOString(),
        })
        .where(
          and(
            eq(openFinanceConsents.id, consentId),
            eq(openFinanceConsents.status, "active"),
          ),
        ),
    );

    revalidatePath("/banco/conexoes");
    return { ok: true, message: "Consentimento revogado." };
  } catch (err) {
    logDbError("revokeConsent", err);
    return { ok: false, message: "Erro ao revogar consentimento." };
  }
}
