import "server-only";
import { sql } from "drizzle-orm";
import type { Tx } from "@/lib/db";

export type FinanceEvent =
  | "finance.month_closed"
  | "finance.month_reopened"
  | "finance.transaction_deleted"
  | "finance.transaction_created"
  | "finance.batch_categorized"
  | "bank.sync_started"
  | "bank.sync_completed"
  | "bank.connection_created"
  | "bank.connection_removed"
  | "bank.conciliation_resolved"
  | "admin.user_created"
  | "admin.user_updated"
  | "admin.permission_changed"
  | "integration.beely_sync"
  | "integration.webhook_received";

export async function auditFinance(
  tx: Tx,
  userId: string,
  action: FinanceEvent,
  details: Record<string, unknown> = {},
) {
  await tx.execute(
    sql`select app.audit_event(${userId}::uuid, ${action}, ${JSON.stringify(details)}::jsonb)`,
  );
}
