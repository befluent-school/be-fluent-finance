"use client";

import { useState, useTransition } from "react";
import { runBeelySync } from "@/app/actions/integration";

export function IntegrationPanel() {
  const [isPending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  return (
    <div className="flex items-center gap-3">
      <button
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            const r = await runBeelySync();
            setMsg({ ok: r.ok, text: r.message });
          })
        }
        className="rounded-md bg-gradient-to-b from-amber-300 to-amber-500 px-4 py-2 text-sm font-semibold text-ink-950 glow-amber hover:brightness-105 disabled:opacity-60"
      >
        {isPending ? "Sincronizando..." : "Sincronizar Beely"}
      </button>
      {msg && (
        <span className={`text-sm ${msg.ok ? "text-status-paid" : "text-status-overdue"}`}>
          {msg.text}
        </span>
      )}
    </div>
  );
}
