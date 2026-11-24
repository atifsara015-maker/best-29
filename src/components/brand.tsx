import { cn } from "@/lib/utils";
import { BRAND_LOGO_URL } from "@/lib/brand-logo";

export const BRAND_SUBTITLE = "ALL YOUNG GENERATION OF MIAZI BARI";
export const BRAND_MOTTO = "WE FOR TOMORROW";

export function Crest({ className }: { className?: string }) {
  if (BRAND_LOGO_URL) {
    return (
      <img
        src={BRAND_LOGO_URL}
        alt="BEST29"
        className={cn("size-12 shrink-0 rounded-xl bg-card object-contain p-1", className)}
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

/** Logo + BEST29 + the "ALL YOUNG GENERATION OF MIAZI BARI" line. `subtitle` shows as a small section label. */
export function Wordmark({ subtitle, className }: { subtitle?: string; className?: string }) {
  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)}>
      <Crest />
      <div className="min-w-0 leading-tight">
        <div className="flex items-center gap-2">
          <span className="font-display text-xl font-semibold tracking-wide sm:text-2xl">
            BEST<span className="text-crimson-light">29</span>
          </span>
          {subtitle ? (
            <span className="rounded-full border border-current/25 px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.16em] opacity-75">
              {subtitle}
            </span>
          ) : null}
        </div>
        <div className="mt-0.5 text-[10px] font-normal uppercase tracking-[0.12em] opacity-80 sm:text-xs">
          {BRAND_SUBTITLE}
        </div>
      </div>
    </div>
  );
}

/** Small, elegant "WE FOR TOMORROW" tagline. */
export function Motto({ className }: { className?: string }) {
  return (
    <p
      className={cn(
        "flex items-center gap-2 whitespace-nowrap font-display text-[10px] italic tracking-[0.28em] text-crimson-light sm:text-xs",
        className,
      )}
    >
      <span className="h-px w-5 bg-crimson-light/70" aria-hidden="true" />
      {BRAND_MOTTO}
    </p>
  );
}

/** Site header row: brand on the left, motto in the top-right corner (its own top line on small phones). */
export function BrandBar({ subtitle, className }: { subtitle?: string; className?: string }) {
  return (
    <div className={cn("flex flex-col-reverse gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4", className)}>
      <Wordmark {...(subtitle ? { subtitle } : {})} />
      <Motto className="self-end sm:mt-1.5 sm:self-start" />
    </div>
  );
}
