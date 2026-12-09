import { BRAND_LOGO_URL } from "@/lib/brand-logo";
import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronRight,
  Droplet,
  Facebook,
  Loader2,
  Lock,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";

import { BrandBar } from "@/components/brand";
import { InstallAppButton } from "@/components/install-app-button";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { getRoster, submitMemberInfo, type RosterEntry } from "@/lib/portal.functions";
import { BLOOD_GROUPS, memberInfoSchema, type BloodGroup } from "@/lib/validation";
import { toPassportJpeg } from "@/lib/photo";

const rosterQuery = queryOptions({
  queryKey: ["roster"],
  queryFn: () => getRoster(),
});

const SITE_URL = "https://best29.lovable.app/";
const FACEBOOK_URL = "https://www.facebook.com/best29miazibari";

export const Route = createFileRoute("/")({
  head: () => {
    const title = "BEST29 | Best-29 Feni – Official Website";
    const description =
      "BEST29 (Best 29) is a youth community organization in Feni, Bangladesh — All Young Generation of Miazi Bari. Official website and member portal.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { name: "keywords", content: "BEST29, Best 29, Best-29, Best-29 Feni, BEST29 Feni, Miazi Bari, Feni Bangladesh" },
        { name: "robots", content: "index, follow" },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:url", content: SITE_URL },
        { property: "og:site_name", content: "BEST29" },
        { name: "twitter:card", content: "summary_large_image" },
        {
          name: "google-site-verification",
          content: "VCXYzprpro7GorD4MeqCnMG8iQPyX2PtnQuiRD4QfxY",
        },
      ],
      links: [{ rel: "canonical", href: SITE_URL }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Organization",
            name: "BEST29",
            alternateName: ["Best 29", "Best-29", "Best-29 Feni", "BEST29 Feni", "All Young Generation of Miazi Bari"],
            slogan: "We for Tomorrow",
            url: SITE_URL,
            logo: BRAND_LOGO_URL,
            address: { "@type": "PostalAddress", addressLocality: "Feni", addressCountry: "BD" },
            sameAs: [FACEBOOK_URL].filter(Boolean),
          }),
        },
      ],
    };
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(rosterQuery),
  component: PortalPage,
});

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

function PortalPage() {
  const { data: roster } = useSuspenseQuery(rosterQuery);
  const [selected, setSelected] = useState<RosterEntry | null>(null);
  const [doneName, setDoneName] = useState<string | null>(null);
  const submittedCount = roster.filter((r) => r.submitted).length;

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-brand-gradient text-brand-foreground">
        <div className="mx-auto max-w-xl px-5 pb-24 pt-[max(1.25rem,env(safe-area-inset-top))]">
          <BrandBar />
          <div className="mt-8 animate-rise">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-crimson-light">Welcome, member</p>
            <h1 className="mt-2 text-[2rem] font-semibold leading-[1.1] sm:text-4xl">
              {selected ? "Your details" : doneName ? "All done" : "Find your name"}
            </h1>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-brand-muted">
              {selected
                ? "Add your passport-size photo and a few details. It only takes a minute."
                : doneName
                  ? "Thank you for completing your Best29 member details."
                  : "Search for your registered name, select it, and submit your information securely."}
            </p>
          </div>
          <div className="crimson-rule mt-7 opacity-60" />
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-brand-muted">
            <div className="flex items-center gap-4">
              <span>
                <strong className="font-semibold text-brand-foreground">{roster.length}</strong> registered
              </span>
              <span className="size-1 rounded-full bg-crimson-light" />
              <span>
                <strong className="font-semibold text-brand-foreground">{submittedCount}</strong> submitted
              </span>
            </div>
            <InstallAppButton />
          </div>
        </div>
      </header>

      <main className="mx-auto -mt-16 max-w-xl px-4 pb-10">
        {doneName ? (
          <SuccessCard onBack={() => setDoneName(null)} />
        ) : selected ? (
          <MemberForm
            member={selected}
            onBack={() => setSelected(null)}
            onDone={(name) => {
              setSelected(null);
              setDoneName(name);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        ) : (
          <NameSearch
            roster={roster}
            onSelect={(m) => {
              setSelected(m);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}

        <div className="mt-8 flex flex-col items-center gap-3 text-center text-xs text-muted-foreground">
          <Button asChild variant="outline" className="h-11 rounded-xl">
            <Link to="/members">
              <Users /> View member details
            </Link>
          </Button>
          <p className="flex items-center gap-1.5">
            <Lock className="size-3.5 text-crimson" />
            Submitted details are visible only with the Best29 member passcode.
          </p>
          <Link to="/auth" className="font-medium text-primary underline-offset-4 hover:underline">
            Admin login
          </Link>
        </div>

        <section aria-labelledby="about-best29" className="mt-10 rounded-2xl border bg-card p-5 text-sm leading-relaxed text-muted-foreground">
          <h2 id="about-best29" className="text-base font-semibold text-foreground">About BEST29</h2>
          <p className="mt-2">
            BEST29 (Best-29) is a community organization of the young generation of Miazi Bari in Feni, Bangladesh.
            Guided by our motto "We for Tomorrow", members work together on community activities, social welfare and
            youth initiatives for our area.
          </p>
          <p className="mt-2">This is the official BEST29 website and member portal.</p>
          <p className="mt-3">
            <a
              href={FACEBOOK_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline"
            >
              <Facebook className="size-4" />
              Follow BEST29 on Facebook
            </a>
          </p>
        </section>
      </main>
    </div>
  );
}

function NameSearch({ roster, onSelect }: { roster: RosterEntry[]; onSelect: (m: RosterEntry) => void }) {
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? roster.filter((r) => r.name.toLowerCase().includes(s)) : roster;
  }, [q, roster]);

  return (
    <section className="animate-rise overflow-hidden rounded-2xl border bg-card shadow-card">
      <div className="border-b p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Type your name…"
            aria-label="Search your name"
            className="h-12 rounded-xl pl-11 text-base"
            autoComplete="off"
          />
        </div>
      </div>
      <ul className="max-h-[60vh] divide-y overflow-y-auto" role="listbox" aria-label="Registered members">
        {filtered.length === 0 ? (
          <li className="p-8 text-center text-sm text-muted-foreground">
            No matching name. Check the spelling or contact a Best29 admin.
          </li>
        ) : (
          filtered.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                role="option"
                aria-selected={false}
                disabled={m.submitted}
                onClick={() => onSelect(m)}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/60 active:bg-muted disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:bg-transparent"
              >
                <span
                  className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold",
                    m.submitted ? "bg-success-soft text-success" : "bg-crimson-soft text-accent-foreground",
                  )}
                >
                  {m.submitted ? <Check className="size-4" /> : initials(m.name)}
                </span>
                <span className="flex-1 truncate font-medium">{m.name}</span>
                {m.submitted ? (
                  <Badge variant="success">Submitted</Badge>
                ) : (
                  <ChevronRight className="size-5 text-muted-foreground" />
                )}
              </button>
            </li>
          ))
        )}
      </ul>
    </section>
  );
}

type FieldErrors = Partial<Record<"photo" | "fullName" | "dateOfBirth" | "phone" | "bloodGroup" | "nid", string | undefined>>;

function MemberForm({
  member,
  onBack,
  onDone,
}: {
  member: RosterEntry;
  onBack: () => void;
  onDone: (name: string) => void;
}) {
  const queryClient = useQueryClient();
  const submit = useServerFn(submitMemberInfo);
  const fileRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [fullName, setFullName] = useState(member.name);
  const [dob, setDob] = useState("");
  const [phone, setPhone] = useState("");
  const [bloodGroup, setBloodGroup] = useState<BloodGroup | "">("");
  const [nid, setNid] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const today = new Date().toISOString().slice(0, 10);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setProcessing(true);
    try {
      setPhoto(await toPassportJpeg(file));
      setErrors((e) => ({ ...e, photo: undefined }));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not use this photo.");
    } finally {
      setProcessing(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = memberInfoSchema.safeParse({
      memberId: member.id,
      fullName,
      dateOfBirth: dob,
      phone,
      bloodGroup,
      nid,
    });
    const next: FieldErrors = {};
    if (!photo) next.photo = "Please upload a passport-size photo";
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof FieldErrors;
        if (!next[key]) next[key] = issue.message;
      }
    }
    setErrors(next);
    if (Object.keys(next).length > 0 || !parsed.success || !photo) {
      toast.error("Please check the highlighted fields.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await submit({ data: { ...parsed.data, photo } });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["roster"] });
      onDone(parsed.data.fullName);
    } catch {
      toast.error("Something went wrong. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="animate-rise rounded-2xl border bg-card p-5 shadow-card">
      <button
        type="button"
        onClick={onBack}
        className="-ml-1 flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Not you? Change name
      </button>
      <div className="mt-3 flex items-center gap-2">
        <ShieldCheck className="size-5 text-crimson" />
        <h2 className="text-xl font-semibold">{member.name}</h2>
      </div>

      {/* Photo */}
      <div className="mt-6">
        <Label className="text-sm font-semibold">Passport-size photo</Label>
        <div className="mt-2 flex items-center gap-4">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className={cn(
              "relative grid aspect-[3/4] w-28 shrink-0 place-items-center overflow-hidden rounded-xl border-2 border-dashed bg-muted/50 transition-colors hover:border-crimson",
              errors.photo ? "border-destructive" : "border-input",
              photo && "border-solid border-crimson",
            )}
            aria-label={photo ? "Change photo" : "Upload photo"}
          >
            {processing ? (
              <Loader2 className="size-6 animate-spin text-muted-foreground" />
            ) : photo ? (
              <img src={photo} alt="Your photo preview" className="size-full object-cover" />
            ) : (
              <div className="flex flex-col items-center gap-1.5 px-2 text-center text-muted-foreground">
                <Camera className="size-6" />
                <span className="text-[11px] font-medium leading-tight">Tap to upload</span>
              </div>
            )}
          </button>
          <div className="text-xs leading-relaxed text-muted-foreground">
            <p>Clear, front-facing photo with a plain background.</p>
            <p className="mt-1">It will be cropped to passport size automatically.</p>
            {photo ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => fileRef.current?.click()}
              >
                Change photo
              </Button>
            ) : null}
          </div>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
        {errors.photo ? <p className="mt-2 text-xs text-destructive">{errors.photo}</p> : null}
      </div>

      <div className="mt-6 space-y-5">
        <Field label="Full name" htmlFor="fullName" error={errors.fullName}>
          <Input
            id="fullName"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              setErrors((er) => ({ ...er, fullName: undefined }));
            }}
            autoComplete="name"
            maxLength={120}
            className="h-12 rounded-xl text-base"
            aria-invalid={!!errors.fullName}
          />
        </Field>

        <Field label="Date of birth" htmlFor="dob" error={errors.dateOfBirth}>
          <Input
            id="dob"
            type="date"
            value={dob}
            max={today}
            min="1900-01-01"
            onChange={(e) => {
              setDob(e.target.value);
              setErrors((er) => ({ ...er, dateOfBirth: undefined }));
            }}
            className="h-12 rounded-xl text-base"
            aria-invalid={!!errors.dateOfBirth}
          />
        </Field>

        <Field label="Phone number" htmlFor="phone" error={errors.phone}>
          <Input
            id="phone"
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              setErrors((er) => ({ ...er, phone: undefined }));
            }}
            placeholder="+880 1XXX-XXXXXX"
            autoComplete="tel"
            maxLength={20}
            className="h-12 rounded-xl text-base"
            aria-invalid={!!errors.phone}
          />
        </Field>

        <Field label="Bangladesh NID number (optional)" htmlFor="nid" error={errors.nid}>
          <Input
            id="nid"
            inputMode="numeric"
            value={nid}
            onChange={(e) => {
              setNid(e.target.value);
              setErrors((er) => ({ ...er, nid: undefined }));
            }}
            placeholder="10, 13 or 17 digits"
            autoComplete="off"
            maxLength={17}
            className="h-12 rounded-xl text-base"
            aria-invalid={!!errors.nid}
          />
          <p className="mt-1.5 text-xs text-muted-foreground">Leave blank if you don't have an NID card.</p>
        </Field>

        <div>
          <Label className="text-sm font-semibold">Blood group (optional)</Label>
          <div className="mt-2 grid grid-cols-4 gap-2" role="radiogroup" aria-label="Blood group">
            {BLOOD_GROUPS.map((g) => (
              <button
                key={g}
                type="button"
                role="radio"
                aria-checked={bloodGroup === g}
                onClick={() => {
                  setBloodGroup((cur) => (cur === g ? "" : g));
                  setErrors((e) => ({ ...e, bloodGroup: undefined }));
                }}
                className={cn(
                  "flex h-12 items-center justify-center gap-1 rounded-xl border text-sm font-semibold transition-all",
                  bloodGroup === g
                    ? "border-brand bg-brand text-brand-foreground shadow-sm"
                    : "border-input bg-background hover:border-crimson",
                )}
              >
                <Droplet className={cn("size-3.5", bloodGroup === g ? "text-crimson-light" : "text-destructive/70")} />
                {g}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Leave blank if you don't know it. Tap a selected group again to clear it.
          </p>
          {errors.bloodGroup ? <p className="mt-2 text-xs text-destructive">{errors.bloodGroup}</p> : null}
        </div>
      </div>

      <Button type="submit" variant="crimson" size="xl" className="mt-8 w-full" disabled={submitting || processing}>
        {submitting ? <Loader2 className="animate-spin" /> : <Check />}
        {submitting ? "Submitting…" : "Submit my information"}
      </Button>
      <p className="mt-3 text-center text-[11px] text-muted-foreground">
        You can submit once. Contact an admin if something needs to be corrected.
      </p>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div>
      <Label htmlFor={htmlFor} className="text-sm font-semibold">
        {label}
      </Label>
      <div className="mt-2">{children}</div>
      {error ? <p className="mt-1.5 text-xs text-destructive">{error}</p> : null}
    </div>
  );
}

function SuccessCard({ onBack }: { onBack: () => void }) {
  return (
    <section className="animate-rise rounded-2xl border bg-card p-8 text-center shadow-card">
      <div className="mx-auto grid size-16 place-items-center rounded-full bg-crimson-gradient shadow-crimson">
        <Check className="size-8 text-crimson-foreground" strokeWidth={2.5} />
      </div>
      <h2 className="mt-5 text-2xl font-semibold">Submission received</h2>
      <p className="mx-auto mt-2 max-w-xs text-sm text-muted-foreground">
        Your information has been submitted securely to Best29. No further action is needed.
      </p>
      <Button variant="outline" className="mt-6" onClick={onBack}>
        Back to member list
      </Button>
    </section>
  );
}
