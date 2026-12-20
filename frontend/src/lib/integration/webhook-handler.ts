import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import { eq, sql } from "drizzle-orm";
import type { Tx } from "@/lib/db";
import { integrationWebhooks } from "@/lib/db/schema";
import { env } from "@/lib/env";

/**
 * Valida assinatura HMAC-SHA256 de webhook.
 * O segredo é derivado do APP_SECRET por fonte.
 */
export function verifyWebhookSignature(
  source: string,
  payload: string,
  signature: string,
): boolean {
  const secret = `webhook:${source}:${env().APP_SECRET}`;
  const expected = createHmac("sha256", secret).update(payload).digest("hex");
  try {
    return timingSafeEqual(Buffer.from(signature, "hex"), Buffer.from(expected, "hex"));
  } catch {
    return false;
  }
}

/**
 * Registra um webhook recebido (idempotente).
 * Retorna o ID do registro ou null se for replay.
 */
export async function receiveWebhook(
  tx: Tx,
  source: "beely" | "app" | "asaas",
  eventType: string,
  payload: Record<string, unknown>,
  idempotencyKey: string | null,
  signature: string | null,
): Promise<{ id: string; isNew: boolean }> {
  if (idempotencyKey) {
    const existing = await tx
      .select({ id: integrationWebhooks.id, status: integrationWebhooks.status })
      .from(integrationWebhooks)
      .where(eq(integrationWebhooks.idempotencyKey, idempotencyKey))
      .limit(1);

    if (existing.length > 0) {
      return { id: existing[0]!.id, isNew: false };
    }
  }

  const [row] = await tx
    .insert(integrationWebhooks)
    .values({
      source,
      eventType,
      payload,
      idempotencyKey,
      signature,
      status: "pending",
    })
    .returning({ id: integrationWebhooks.id });

  return { id: row!.id, isNew: true };
}

/**
 * Marca um webhook como processado ou com erro.
 */
export async function markWebhookProcessed(
  tx: Tx,
  webhookId: string,
  status: "done" | "error" | "skipped",
  error?: string,
): Promise<void> {
  await tx
    .update(integrationWebhooks)
    .set({
      status,
      error: error?.slice(0, 1000) ?? null,
      processedAt: sql`now()`,
      attempts: sql`${integrationWebhooks.attempts} + 1`,
    })
    .where(eq(integrationWebhooks.id, webhookId));
}
