import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState, type FormEvent } from "react";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";
import { ArrowLeft, CalendarDays, Droplet, IdCard, KeyRound, Loader2, Lock, Phone, Search, Users } from "lucide-react";

import { BrandBar } from "@/components/brand";
import { CorrectionRequestDialog } from "@/components/correction-request-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  getMemberDirectory,
  lockMemberDirectory,
  unlockMemberDirectory,
  type DirectoryMember,
} from "@/lib/directory.functions";

const directoryQuery = queryOptions({
  queryKey: ["member-directory"],
  queryFn: () => getMemberDirectory(),
  staleTime: 5 * 60 * 1000,
});

export const Route = createFileRoute("/members")({
  head: () => ({
    meta: [
      { title: "Member Details — Best29 Member Portal" },
      { name: "description", content: "Best29 members: enter the member passcode to view member details." },
      { property: "og:title", content: "Member Details — Best29" },
      { property: "og:description", content: "Private Best29 member directory, protected by the member passcode." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(directoryQuery),
  component: MembersPage,
});

function MembersPage() {
  const { data } = useSuspenseQuery(directoryQuery);
  return (
    <div className="min-h-screen bg-background">
      <header className="bg-brand-gradient text-brand-foreground">
        <div className="mx-auto max-w-xl px-5 pb-24 pt-[max(1.25rem,env(safe-area-inset-top))]">
          <BrandBar />
          <div className="mt-8 animate-rise">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.25em] text-crimson-light hover:underline"
            >
              <ArrowLeft className="size-3.5" /> Member portal
            </Link>
            <h1 className="mt-2 text-[2rem] font-semibold leading-[1.1] sm:text-4xl">Member details</h1>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-brand-muted">
              {data.unlocked
                ? "Tap a name to view that member's details. Viewing only."
                : "Enter the shared Best29 member passcode to view member details."}
            </p>
          </div>
          <div className="crimson-rule mt-7 opacity-60" />
        </div>
      </header>
      <main className="mx-auto -mt-16 max-w-xl px-4 pb-10">
        {data.unlocked ? <Directory members={data.members} /> : <UnlockCard configured={data.configured} />}
      </main>
    </div>
  );
}

function UnlockCard({ configured }: { configured: boolean }) {
  const queryClient = useQueryClient();
  const unlock = useServerFn(unlockMemberDirectory);
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!passcode.trim()) {
      setError("Enter the member passcode");
      return;
    }
    setBusy(true);
    try {
      const res = await unlock({ data: { passcode } });
      if (!res.ok) {
        setError(res.error ?? "Incorrect passcode. Please try again.");
        return;
      }
      setPasscode("");
      await queryClient.invalidateQueries({ queryKey: ["member-directory"] });
    } catch {
      toast.error("Something went wrong. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="animate-rise rounded-2xl border bg-card p-6 shadow-card">
      <div className="grid size-12 place-items-center rounded-xl bg-crimson-soft">
        <KeyRound className="size-6 text-accent-foreground" />
      </div>
      <h2 className="mt-4 text-xl font-semibold">Members only</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {configured
          ? "Ask a Best29 admin for the member passcode if you don't have it."
          : "Member viewing hasn't been set up yet. Please ask a Best29 admin."}
      </p>
      <div className="mt-5">
        <Label htmlFor="passcode" className="text-sm font-semibold">
          Member passcode
        </Label>
        <Input
          id="passcode"
          type="password"
          value={passcode}
          onChange={(e) => {
            setPasscode(e.target.value);
            setError(null);
          }}
          autoComplete="current-password"
          maxLength={64}
          className="mt-2 h-12 rounded-xl text-base"
          aria-invalid={!!error}
          disabled={!configured}
        />
        {error ? <p className="mt-1.5 text-xs text-destructive">{error}</p> : null}
      </div>
      <Button type="submit" variant="crimson" size="xl" className="mt-6 w-full" disabled={busy || !configured}>
        {busy ? <Loader2 className="animate-spin" /> : <Lock />} View member details
      </Button>
    </form>
  );
}

function Directory({ members }: { members: DirectoryMember[] }) {
  const queryClient = useQueryClient();
  const lock = useServerFn(lockMemberDirectory);
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s
      ? members.filter((m) => m.name.toLowerCase().includes(s) || (m.details?.fullName.toLowerCase().includes(s) ?? false))
      : members;
  }, [q, members]);
  const open = members.find((m) => m.id === openId) ?? null;

  async function onLock() {
    try {
      await lock();
      const locked = await getMemberDirectory();
      queryClient.setQueryData(["member-directory"], locked);
    } catch {
      toast.error("Could not lock member details. Please try again.");
    }
  }

  return (
    <>
      <section className="animate-rise overflow-hidden rounded-2xl border bg-card shadow-card">
        <div className="border-b p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search a name…"
              aria-label="Search members"
              className="h-12 rounded-xl pl-11 text-base"
              autoComplete="off"
            />
          </div>
        </div>
        <ul className="max-h-[65vh] divide-y overflow-y-auto">
          {list.length === 0 ? (
            <li className="p-8 text-center text-sm text-muted-foreground">No matching name.</li>
          ) : (
            list.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(m.id)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60 active:bg-muted"
                >
                  <div className="grid aspect-[3/4] w-10 shrink-0 place-items-center overflow-hidden rounded-md bg-muted">
                    {m.details?.photoUrl ? (
                      <ProtectedImg src={m.details.photoUrl} alt="" className="size-full object-cover" />
                    ) : (
                      <Users className="size-4 text-muted-foreground" />
                    )}
                  </div>
                  <span className="min-w-0 flex-1 truncate font-medium">{m.name}</span>
                  {m.details ? null : <Badge variant="pending">Not submitted</Badge>}
                </button>
              </li>
            ))
          )}
        </ul>
      </section>
      <div className="mt-6 text-center">
        <Button variant="ghost" size="sm" onClick={onLock}>
          <Lock /> Lock member details on this device
        </Button>
      </div>
      <DetailsDialog member={open} onClose={() => setOpenId(null)} />
    </>
  );
}

/** Member photos are view-only: no long-press save menu or dragging. */
function ProtectedImg(props: { src: string; alt: string; className?: string }) {
  return (
    <img
      {...props}
      draggable={false}
      onContextMenu={(e) => e.preventDefault()}
      className={`${props.className ?? ""} pointer-events-none select-none [-webkit-touch-callout:none]`}
      loading="lazy"
    />
  );
}

function DetailsDialog({ member, onClose }: { member: DirectoryMember | null; onClose: () => void }) {
  const d = member?.details ?? null;
  const [correcting, setCorrecting] = useState(false);
  return (
    <>
    <Dialog open={!!member && !correcting} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl sm:max-w-md">
        {member ? (
          <>
            <DialogHeader className="text-left">
              <DialogTitle className="font-display text-xl">{member.name}</DialogTitle>
              <DialogDescription>{d ? "Member details" : "This member hasn't submitted yet."}</DialogDescription>
            </DialogHeader>
            {d ? (
              <div className="space-y-4">
                <div className="mx-auto aspect-[3/4] w-44 overflow-hidden rounded-xl border-2 border-crimson/50 bg-muted shadow-card">
                  {d.photoUrl ? <ProtectedImg src={d.photoUrl} alt={`Photo of ${d.fullName}`} className="size-full object-cover" /> : null}
                </div>
                <dl className="divide-y rounded-xl border">
                  <Row label="Full name" value={d.fullName} />
                  <Row label="Phone" value={d.phone} icon={Phone} />
                  <Row label="Date of birth" value={format(parseISO(d.dateOfBirth), "d MMMM yyyy")} icon={CalendarDays} />
                  <Row label="NID number" value={d.nid ?? "Not provided"} icon={IdCard} />
                  <Row label="Blood group" value={d.bloodGroup ?? "Not provided"} icon={Droplet} />
                </dl>
                <Button variant="outline" className="w-full" onClick={() => setCorrecting(true)}>Request a correction to my details</Button>
              </div>
            ) : null}
          </>
        ) : null}
      </DialogContent>
    </Dialog>
    {correcting && member && d ? <CorrectionRequestDialog key={member.id} member={member} onClose={() => setCorrecting(false)} /> : null}
    </>
  );
}

function Row({ label, value, icon: Icon }: { label: string; value: string; icon?: typeof Users }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <dt className="flex items-center gap-2 text-sm text-muted-foreground">
        {Icon ? <Icon className="size-4 text-crimson" /> : null}
        {label}
      </dt>
      <dd className="text-right text-sm font-semibold">{value}</dd>
    </div>
  );
}
