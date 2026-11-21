import { cn } from "@/lib/utils";
import { BRAND_LOGO_URL } from "@/lib/brand-logo";

export function Crest({ className }: { className?: string }) {
  if (BRAND_LOGO_URL) {
    return (
      <img
        src={BRAND_LOGO_URL}
        alt="BEST29"
        className={cn("size-11 rounded-xl bg-card object-contain p-0.5 shadow-crimson", className)}
      />
    );
  }
  return (
    <div
      className={cn(
        "relative grid size-11 place-items-center rounded-xl border border-crimson/40 bg-card shadow-crimson",
        className,
      )}
      aria-hidden="true"
    >
      <span className="font-display text-lg font-semibold leading-none text-crimson-gradient">29</span>
      <span className="absolute inset-1 rounded-lg border border-brand/15" />
    </div>
  );
}

export function Wordmark({ subtitle, className }: { subtitle?: string; className?: string }) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <Crest />
      <div className="leading-tight">
        <div className="font-display text-xl font-semibold tracking-wide">
          BEST<span className="text-crimson-light">29</span>
        </div>
        {subtitle ? (
          <div className="text-[11px] font-medium uppercase tracking-[0.22em] opacity-70">{subtitle}</div>
        ) : null}
      </div>
    </div>
  );
}
