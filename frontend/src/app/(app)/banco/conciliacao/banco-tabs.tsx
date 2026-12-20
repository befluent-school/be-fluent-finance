"use client";

import { useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";

export function BancoTabs({
  importTab,
  extratoTab,
  conciliacaoTab,
}: {
  importTab: ReactNode;
  extratoTab: ReactNode;
  conciliacaoTab?: ReactNode;
}) {
  const searchParams = useSearchParams();
  const hasExtratoFilters = ["de", "ate", "tipo", "pagina"].some((key) => searchParams.has(key));
  const initialTab = searchParams.get("tab") === "conciliacao" ? "conciliacao" : hasExtratoFilters ? "extrato" : "importar";
  const [tab, setTab] = useState<"importar" | "extrato" | "conciliacao">(initialTab);

  return (
    <div>
      <div className="mt-4 flex gap-4 border-b border-ink-700 text-sm">
        <button
          onClick={() => setTab("importar")}
          className={`border-b-2 px-1 pb-2 font-semibold transition ${
            tab === "importar" ? "border-amber-500 text-ink-50" : "border-transparent text-ink-300 hover:text-ink-50"
          }`}
        >
          Importar
        </button>
        <button
          onClick={() => setTab("extrato")}
          className={`border-b-2 px-1 pb-2 font-semibold transition ${
            tab === "extrato" ? "border-amber-500 text-ink-50" : "border-transparent text-ink-300 hover:text-ink-50"
          }`}
        >
          Extrato completo
        </button>
        {conciliacaoTab && (
          <button
            onClick={() => setTab("conciliacao")}
            className={`border-b-2 px-1 pb-2 font-semibold transition ${
              tab === "conciliacao" ? "border-amber-500 text-ink-50" : "border-transparent text-ink-300 hover:text-ink-50"
            }`}
          >
            Conciliação
          </button>
        )}
      </div>

      <div className={tab === "importar" ? "mt-6" : "hidden"}>{importTab}</div>
      <div className={tab === "extrato" ? "mt-6" : "hidden"}>{extratoTab}</div>
      {conciliacaoTab && <div className={tab === "conciliacao" ? "mt-6" : "hidden"}>{conciliacaoTab}</div>}
    </div>
  );
}
