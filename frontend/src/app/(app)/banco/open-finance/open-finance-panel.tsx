"use client";

import { useState, useTransition } from "react";
import { revokeConsent } from "@/app/actions/open-finance";

export function OpenFinancePanel({ consentId }: { consentId: string }) {
  const [isPending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmRevoke, setConfirmRevoke] = useState(false);

  return (
    <div className="mt-3 flex items-center gap-2 border-t border-ink-700/60 pt-3">
      {confirmRevoke ? (
        <>
          <span className="text-xs text-ink-300">Revogar este consentimento?</span>
          <button
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                const r = await revokeConsent(consentId);
                setMsg({ ok: r.ok, text: r.message });
                setConfirmRevoke(false);
              })
            }
            className="rounded-md bg-status-overdue/15 px-2 py-1 text-xs font-semibold text-status-overdue"
          >
            Confirmar revogação
          </button>
          <button
            onClick={() => setConfirmRevoke(false)}
            className="text-xs text-ink-400 hover:text-ink-50"
          >
            Cancelar
          </button>
        </>
      ) : (
        <button
          onClick={() => setConfirmRevoke(true)}
          className="text-xs text-ink-500 hover:text-status-overdue"
        >
          Revogar consentimento
        </button>
      )}
      {msg && (
        <span className={`text-xs ${msg.ok ? "text-status-paid" : "text-status-overdue"}`}>
          {msg.text}
        </span>
      )}
    </div>
  );
}
