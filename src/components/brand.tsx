import { cn } from "@/lib/utils";

export function Crest({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative grid size-11 place-items-center rounded-xl border border-gold/60 bg-navy-deep shadow-gold",
        className,
      )}
      aria-hidden="true"
    >
      <span className="font-display text-lg font-semibold leading-none text-gold-gradient">29</span>
      <span className="absolute inset-1 rounded-lg border border-gold/20" />
    </div>
  );
}

export function Wordmark({ subtitle, className }: { subtitle?: string; className?: string }) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <Crest />
      <div className="leading-tight">
        <div className="font-display text-xl font-semibold tracking-wide">
          BEST<span className="text-gold">29</span>
        </div>
        {subtitle ? (
          <div className="text-[11px] font-medium uppercase tracking-[0.22em] opacity-70">{subtitle}</div>
        ) : null}
      </div>
    </div>
  );
}
