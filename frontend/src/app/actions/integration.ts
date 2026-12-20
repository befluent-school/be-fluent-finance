"use server";

import { revalidatePath } from "next/cache";
import { desc, eq, sql } from "drizzle-orm";
import { withUser } from "@/lib/db";
import { identityMappings, integrationSyncLog } from "@/lib/db/schema";
import { logDbError } from "@/lib/db/errors";
import { FORBIDDEN_MESSAGE, getActionUser } from "@/lib/auth/session";
import { Policies } from "@/lib/auth/policies";
import { syncBeelyIdentities } from "@/lib/integration/sync-beely";

export async function runBeelySync(): Promise<{ ok: boolean; message: string }> {
  const user = await getActionUser(Policies.manageFinance);
  if (!user) return { ok: false, message: FORBIDDEN_MESSAGE };

  try {
    const result = await withUser(user.id, (tx) => syncBeelyIdentities(tx));
    revalidatePath("/crm");
    revalidatePath("/integracao");
    return {
      ok: true,
      message: `Sync Beely: ${result.created} novo(s), ${result.updated} atualizado(s), ${result.conflicts} divergência(s).`,
    };
  } catch (err) {
    logDbError("runBeelySync", err);
    return { ok: false, message: "Erro ao sincronizar com Beely." };
  }
}

export type IdentityRow = {
  id: string;
  canonicalEmail: string;
  financeiroStudentId: string | null;
  beelyContactId: string | null;
  beelyDealId: string | null;
  appUserId: string | null;
  status: string;
  divergenceNotes: string | null;
};

export async function listIdentityMappings(): Promise<IdentityRow[]> {
  const user = await getActionUser(Policies.ownerOrSocio);
  if (!user) return [];

  try {
    return await withUser(user.id, (tx) =>
      tx
        .select({
          id: identityMappings.id,
          canonicalEmail: identityMappings.canonicalEmail,
          financeiroStudentId: identityMappings.financeiroStudentId,
          beelyContactId: identityMappings.beelyContactId,
          beelyDealId: identityMappings.beelyDealId,
          appUserId: identityMappings.appUserId,
          status: identityMappings.status,
          divergenceNotes: identityMappings.divergenceNotes,
        })
        .from(identityMappings)
        .orderBy(identityMappings.canonicalEmail)
        .limit(500),
    );
  } catch {
    return [];
  }
}

export type SyncLogRow = {
  id: string;
  source: string;
  direction: string;
  entityType: string;
  action: string;
  details: Record<string, unknown>;
  createdAt: string;
};

export async function listRecentSyncLogs(): Promise<SyncLogRow[]> {
  const user = await getActionUser(Policies.ownerOrSocio);
  if (!user) return [];

  try {
    return await withUser(user.id, async (tx) => {
      const rows = await tx
        .select({
          id: integrationSyncLog.id,
          source: integrationSyncLog.source,
          direction: integrationSyncLog.direction,
          entityType: integrationSyncLog.entityType,
          action: integrationSyncLog.action,
          details: integrationSyncLog.details,
          createdAt: integrationSyncLog.createdAt,
        })
        .from(integrationSyncLog)
        .orderBy(desc(integrationSyncLog.createdAt))
        .limit(100);
      return rows.map((r) => ({
        ...r,
        details: (r.details ?? {}) as Record<string, unknown>,
        createdAt: String(r.createdAt),
      }));
    });
  } catch {
    return [];
  }
}

export async function resolveConflict(
  mappingId: string,
  resolution: "keep_financeiro" | "keep_beely" | "merge",
): Promise<{ ok: boolean; message: string }> {
  const user = await getActionUser(Policies.manageFinance);
  if (!user) return { ok: false, message: FORBIDDEN_MESSAGE };

  try {
    await withUser(user.id, (tx) =>
      tx
        .update(identityMappings)
        .set({
          status: resolution === "merge" ? "merged" : "active",
          divergenceNotes: `Resolvido: ${resolution} em ${new Date().toISOString()}`,
          updatedAt: sql`now()`,
        })
        .where(eq(identityMappings.id, mappingId)),
    );
    revalidatePath("/integracao");
    return { ok: true, message: "Conflito resolvido." };
  } catch (err) {
    logDbError("resolveConflict", err);
    return { ok: false, message: "Erro ao resolver conflito." };
  }
}
