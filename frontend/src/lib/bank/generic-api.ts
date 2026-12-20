import "server-only";
import type { BankConnector, FetchResult, NormalizedTxn, ProviderConfig, ProviderCredentials } from "./types";
import { str } from "./types";

/**
 * Conector genérico para APIs bancárias REST. Configurável via config/credentials:
 *
 * config:
 *   base_url        — URL base da API (obrigatório)
 *   transactions_path — caminho GET que retorna transações (default: /transactions)
 *   balance_path     — caminho GET que retorna saldo (default: /balance)
 *   date_param_from  — nome do query param de data início (default: from)
 *   date_param_to    — nome do query param de data fim (default: to)
 *   date_format      — "iso" (YYYY-MM-DD) ou "dmy" (DD/MM/YYYY) (default: iso)
 *   txn_date_field   — campo da data na resposta (default: date)
 *   txn_desc_field   — campo da descrição (default: description)
 *   txn_amount_field — campo do valor (default: amount)
 *   txn_type_field   — campo do tipo entrada/saida (default: type)
 *   txn_type_in      — valor que indica entrada (default: credit)
 *   txn_type_out     — valor que indica saída (default: debit)
 *   txn_id_field     — campo do ID externo (default: id)
 *   txn_array_path   — caminho no JSON até o array (ex: "data.transactions", default: raiz é array)
 *   balance_field    — campo do saldo na resposta (default: balance)
 *
 * credentials:
 *   api_key        — chave de API (vai no header configurado)
 *   auth_header    — nome do header de auth (default: Authorization)
 *   auth_prefix    — prefixo do valor (default: "Bearer ")
 *   custom_headers — JSON de headers extras (opcional)
 */

function formatDate(date: string, format: string): string {
  if (format === "dmy") {
    const [y, m, d] = date.split("-");
    return `${d}/${m}/${y}`;
  }
  return date;
}

function getNestedValue(obj: unknown, path: string): unknown {
  if (!path) return obj;
  const parts = path.split(".");
  let current: unknown = obj;
  for (const part of parts) {
    if (current == null || typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

function buildHeaders(config: ProviderConfig, creds: ProviderCredentials): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  const apiKey = creds.api_key;
  if (apiKey) {
    const headerName = str(config, "auth_header", "Authorization");
    const prefix = str(config, "auth_prefix", "Bearer ");
    headers[headerName] = `${prefix}${apiKey}`;
  }

  const customHeadersRaw = creds.custom_headers;
  if (customHeadersRaw) {
    try {
      const parsed = JSON.parse(customHeadersRaw);
      if (parsed && typeof parsed === "object") {
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === "string") headers[k] = v;
        }
      }
    } catch {
      // ignore malformed custom_headers
    }
  }

  return headers;
}

async function fetchJson(
  url: string,
  headers: Record<string, string>,
): Promise<{ ok: true; data: unknown } | { ok: false; error: string }> {
  try {
    const res = await fetch(url, {
      method: "GET",
      headers,
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      return { ok: false, error: `HTTP ${res.status}: ${body.slice(0, 300)}` };
    }
    const data = await res.json();
    return { ok: true, data };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, error: msg };
  }
}

export const genericApiConnector: BankConnector = {
  provider: "generic_api",
  maxRangeDays: 90,

  async fetchTransactions(
    config: ProviderConfig,
    credentials: ProviderCredentials,
    since: string,
    until: string,
  ): Promise<FetchResult> {
    const baseUrl = str(config, "base_url");
    if (!baseUrl) return { ok: false, error: "base_url não configurada." };

    const txPath = str(config, "transactions_path", "/transactions");
    const dateFrom = str(config, "date_param_from", "from");
    const dateTo = str(config, "date_param_to", "to");
    const dateFmt = str(config, "date_format", "iso");

    const url = new URL(txPath, baseUrl);
    url.searchParams.set(dateFrom, formatDate(since, dateFmt));
    url.searchParams.set(dateTo, formatDate(until, dateFmt));

    const headers = buildHeaders(config, credentials);
    const result = await fetchJson(url.toString(), headers);
    if (!result.ok) return { ok: false, error: result.error };

    const arrayPath = str(config, "txn_array_path", "");
    const rawArray = arrayPath ? getNestedValue(result.data, arrayPath) : result.data;
    if (!Array.isArray(rawArray)) {
      return { ok: false, error: "Resposta da API não contém array de transações." };
    }

    const dateField = str(config, "txn_date_field", "date");
    const descField = str(config, "txn_desc_field", "description");
    const amountField = str(config, "txn_amount_field", "amount");
    const typeField = str(config, "txn_type_field", "type");
    const typeIn = str(config, "txn_type_in", "credit");
    const typeOut = str(config, "txn_type_out", "debit");
    const idField = str(config, "txn_id_field", "id");

    const transactions: NormalizedTxn[] = [];
    let through: string | null = null;

    for (const item of rawArray) {
      if (!item || typeof item !== "object") continue;
      const rec = item as Record<string, unknown>;

      const rawDate = String(rec[dateField] ?? "").slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) continue;

      const rawAmount = Number(rec[amountField]);
      if (!Number.isFinite(rawAmount) || rawAmount === 0) continue;

      const rawType = String(rec[typeField] ?? "").toLowerCase();
      const isCredit = rawType.includes(typeIn.toLowerCase());
      const isDebit = rawType.includes(typeOut.toLowerCase());
      const type: "entrada" | "saida" =
        isCredit ? "entrada" :
        isDebit ? "saida" :
        rawAmount > 0 ? "entrada" : "saida";

      const rawId = rec[idField];
      const externalId = rawId != null ? String(rawId) : null;

      transactions.push({
        date: rawDate,
        description: String(rec[descField] ?? "Transação").slice(0, 500),
        amount: Math.abs(rawAmount),
        type,
        externalId,
      });

      if (!through || rawDate > through) through = rawDate;
    }

    return { ok: true, transactions, through };
  },

  async testConnection(
    config: ProviderConfig,
    credentials: ProviderCredentials,
  ): Promise<FetchResult> {
    const baseUrl = str(config, "base_url");
    if (!baseUrl) return { ok: false, error: "base_url não configurada." };

    const txPath = str(config, "transactions_path", "/transactions");
    const dateFrom = str(config, "date_param_from", "from");
    const dateTo = str(config, "date_param_to", "to");

    const url = new URL(txPath, baseUrl);
    const today = new Date().toISOString().slice(0, 10);
    url.searchParams.set(dateFrom, today);
    url.searchParams.set(dateTo, today);

    const headers = buildHeaders(config, credentials);
    const result = await fetchJson(url.toString(), headers);
    if (!result.ok) return { ok: false, error: result.error };

    return { ok: true, transactions: [], through: null };
  },

  async fetchBalance(
    config: ProviderConfig,
    credentials: ProviderCredentials,
  ): Promise<number | null> {
    const baseUrl = str(config, "base_url");
    if (!baseUrl) return null;

    const balancePath = str(config, "balance_path", "/balance");
    if (!balancePath) return null;

    const url = new URL(balancePath, baseUrl);
    const headers = buildHeaders(config, credentials);
    const result = await fetchJson(url.toString(), headers);
    if (!result.ok) return null;

    const balanceField = str(config, "balance_field", "balance");
    const val = getNestedValue(result.data, balanceField);
    const num = Number(val);
    return Number.isFinite(num) ? num : null;
  },
};
