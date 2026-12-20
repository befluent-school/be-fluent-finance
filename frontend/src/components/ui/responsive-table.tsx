import type { ReactNode } from "react";

/**
 * Wrapper responsivo para tabelas: em desktop mostra a tabela completa,
 * em mobile garante scroll horizontal com sombra de overflow.
 */
export function ResponsiveTable({ children }: { children: ReactNode }) {
  return (
    <div className="card-premium overflow-hidden rounded-lg">
      <div className="overflow-x-auto -mx-px">
        {children}
      </div>
    </div>
  );
}

/**
 * Skeleton de carregamento para cards KPI.
 */
export function KpiSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card-premium animate-pulse rounded-lg p-4">
          <div className="h-3 w-20 rounded bg-ink-700" />
          <div className="mt-3 h-6 w-16 rounded bg-ink-700" />
        </div>
      ))}
    </div>
  );
}

/**
 * Skeleton de carregamento para tabelas.
 */
export function TableSkeleton({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div className="card-premium animate-pulse rounded-lg p-4">
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex gap-4">
            {Array.from({ length: cols }).map((_, j) => (
              <div
                key={j}
                className="h-4 flex-1 rounded bg-ink-700"
                style={{ maxWidth: j === 0 ? "180px" : "120px" }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Estado vazio genérico.
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="card-premium rounded-lg p-8 text-center">
      {icon && <div className="mx-auto mb-3 text-ink-500">{icon}</div>}
      <p className="font-display text-sm font-semibold text-ink-200">{title}</p>
      {description && <p className="mt-1 text-xs text-ink-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
