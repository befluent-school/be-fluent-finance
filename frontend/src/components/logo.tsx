/* eslint-disable @next/next/no-img-element */

export function LogoMark({ className }: { className?: string }) {
  return (
    <img
      src="/brand/logo-symbol.svg"
      alt="Be Fluent"
      width={32}
      height={32}
      className={className ?? "size-8"}
    />
  );
}

export function Logo({
  className,
  showText = true,
}: {
  className?: string;
  showText?: boolean;
}) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className ?? ""}`}>
      <LogoMark />
      {showText && (
        <span className="flex flex-col leading-none">
          <span className="font-display gradient-text text-lg font-extrabold tracking-tight">
            Be Fluent
          </span>
          <span className="text-[10px] font-semibold tracking-[0.22em] text-ink-300 uppercase">
            Financeiro
          </span>
        </span>
      )}
    </span>
  );
}
