import "server-only";
import { sql } from "drizzle-orm";
import type { Tx } from "@/lib/db";

export type BankHealthRow = {
  id: string;
  provider: string;
  label: string;
  active: boolean;
  last_status: string;
  last_error: string | null;
  last_synced_at: string | null;
  last_imported_count: number;
  bank_balance: number | null;
  bank_balance_at: string | null;
  opening_balance: number | null;
  opening_balance_date: string | null;
  sync_window_days: number;
  conciliated_through: string | null;
  conciliation_gap: number | null;
  calculated_balance: number;
  total_entries: number;
  total_exits: number;
  txn_count: number;
  uncategorized_count: number;
  last_txn_date: string | null;
  hours_since_sync: number | null;
  consent_status: string | null;
  consent_expires_at: string | null;
};

export async function getBankHealth(tx: Tx): Promise<BankHealthRow[]> {
  const rows = await tx.execute<BankHealthRow>(
    sql`SELECT * FROM v_bank_health ORDER BY label`,
  );
  return rows as unknown as BankHealthRow[];
}

export type BankHealthSummary = {
  totalProviders: number;
  activeProviders: number;
  healthyProviders: number;
  totalBalance: number;
  totalCalculatedBalance: number;
  totalUncategorized: number;
  oldestSync: number | null;
};

export function summarizeBankHealth(rows: BankHealthRow[]): BankHealthSummary {
  let activeProviders = 0;
  let healthyProviders = 0;
  let totalBalance = 0;
  let totalCalculatedBalance = 0;
  let totalUncategorized = 0;
  let oldestSync: number | null = null;

  for (const r of rows) {
    if (r.active) {
      activeProviders++;
      if (r.last_status === "ok") healthyProviders++;
    }
    if (r.bank_balance != null) totalBalance += r.bank_balance;
    totalCalculatedBalance += r.calculated_balance;
    totalUncategorized += r.uncategorized_count;
    if (r.hours_since_sync != null) {
      if (oldestSync === null || r.hours_since_sync > oldestSync) {
        oldestSync = r.hours_since_sync;
      }
    }
  }

  return {
    totalProviders: rows.length,
    activeProviders,
    healthyProviders,
    totalBalance,
    totalCalculatedBalance,
    totalUncategorized,
    oldestSync,
  };
}
