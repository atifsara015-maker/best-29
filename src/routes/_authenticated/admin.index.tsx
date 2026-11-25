import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";
import {
  CalendarDays,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  IdCard,
  KeyRound,
  Droplet,
  Loader2,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  UserMinus,
  Users,
} from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { buildMemberPdf, downloadBlob } from "@/lib/member-pdf";
import { Label } from "@/components/ui/label";
import { getMemberPasscodeStatus, setMemberPasscode, updateSubmission } from "@/lib/admin.functions";
import { BLOOD_GROUPS, memberInfoSchema, type BloodGroup } from "@/lib/validation";
import { toPassportJpeg } from "@/lib/photo";
import { AdminCorrections, correctionsQuery } from "@/components/admin-corrections";

type Submission = {
  id: string;
  full_name: string;
  date_of_birth: string;
  phone: string;
  blood_group: string | null;
  nid: string | null;
  photo_path: string;
  created_at: string;
};
type MemberRow = { id: string; name: string; submission: Submission | null; photoUrl: string | null };

const BUCKET = "member-photos";

const membersQuery = queryOptions({
  queryKey: ["admin", "members"],
  queryFn: async (): Promise<MemberRow[]> => {
    const { data, error } = await supabase
      .from("members")
      .select("id, name, submissions(id, full_name, date_of_birth, phone, blood_group, nid, photo_path, created_at)")
      .order("name");
    if (error) throw new Error("Could not load members");
    const rows = (data ?? []).map((m) => {
      const s = m.submissions as Submission | Submission[] | null;
      const submission = Array.isArray(s) ? (s[0] ?? null) : s;
      return { id: m.id, name: m.name, submission };
    });
    const paths = rows.flatMap((r) => (r.submission ? [r.submission.photo_path] : []));
    const urls = new Map<string, string>();
    if (paths.length > 0) {
      const { data: signed } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600);
      for (const s of signed ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
    }
    return rows.map((r) => ({
      ...r,
      photoUrl: r.submission ? (urls.get(r.submission.photo_path) ?? null) : null,
    }));
  },
});

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({ meta: [
    { title: "Member Submissions & Corrections — BEST29" },
    { name: "description", content: "Review BEST29 member submissions and admin-approved correction requests." },
    { property: "og:title", content: "Member Submissions & Corrections — BEST29" },
    { property: "og:description", content: "Secure administration of BEST29 member details and corrections." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(membersQuery), context.queryClient.ensureQueryData(correctionsQuery)]),
  component: Dashboard,
});

type Filter = "all" | "submitted" | "pending";

function Dashboard() {
  const { data: members } = useSuspenseQuery(membersQuery);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const total = members.length;
  const submitted = members.filter((m) => m.submission).length;
  const pending = total - submitted;
  const pct = total ? Math.round((submitted / total) * 100) : 0;

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return members.filter((m) => {
      if (filter === "submitted" && !m.submission) return false;
      if (filter === "pending" && m.submission) return false;
      if (!s) return true;
      return (
        m.name.toLowerCase().includes(s) ||
        (m.submission?.full_name.toLowerCase().includes(s) ?? false) ||
        (m.submission?.phone.includes(s) ?? false)
      );
    });
  }, [members, q, filter]);

  const openMember = members.find((m) => m.id === openId) ?? null;

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <Stat icon={Users} label="Total members" value={total} tone="brand" />
        <Stat icon={CheckCircle2} label="Submitted" value={submitted} tone="success" />
        <Stat icon={Clock} label="Pending" value={pending} tone="pending" />
      </section>

      <section className="rounded-2xl border bg-card p-4 shadow-card">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium">Collection progress</span>
          <span className="font-semibold text-accent-foreground">{pct}%</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-crimson-gradient transition-all" style={{ width: `${pct}%` }} />
        </div>
      </section>

      <MemberPasscodeCard />
      <AdminCorrections />

      <section className="overflow-hidden rounded-2xl border bg-card shadow-card">
        <div className="space-y-3 border-b p-4">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search name or phone"
                className="h-11 rounded-xl pl-9 text-base"
                aria-label="Search members"
              />
            </div>
            <Button variant="outline" className="h-11 rounded-xl" onClick={() => setAddOpen(true)}>
              <Plus /> <span className="hidden sm:inline">Add names</span>
            </Button>
          </div>
          <div className="flex gap-1 rounded-xl bg-muted p-1" role="tablist">
            {(
              [
                ["all", `All (${total})`],
                ["submitted", `Submitted (${submitted})`],
                ["pending", `Pending (${pending})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                role="tab"
                aria-selected={filter === key}
                onClick={() => setFilter(key)}
                className={cn(
                  "flex-1 rounded-lg px-2 py-2 text-xs font-semibold transition-colors sm:text-sm",
                  filter === key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <ul className="divide-y">
          {list.length === 0 ? (
            <li className="p-10 text-center text-sm text-muted-foreground">No members match.</li>
          ) : (
            list.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(m.id)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50"
                >
                  <div className="grid aspect-[3/4] w-10 shrink-0 place-items-center overflow-hidden rounded-md bg-muted">
                    {m.photoUrl ? (
                      <img src={m.photoUrl} alt="" className="size-full object-cover" loading="lazy" />
                    ) : (
                      <Users className="size-4 text-muted-foreground" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{m.name}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      {m.submission
                        ? [m.submission.blood_group, m.submission.phone].filter(Boolean).join(" · ")
                        : "Waiting for submission"}
                    </div>
                  </div>
                  {m.submission ? (
                    <Badge variant="success">Submitted</Badge>
                  ) : (
                    <Badge variant="pending">Pending</Badge>
                  )}
                </button>
              </li>
            ))
          )}
        </ul>
      </section>

      <MemberDialog member={openMember} onClose={() => setOpenId(null)} />
      <AddNamesDialog open={addOpen} onOpenChange={setAddOpen} />
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof Users;
  label: string;
  value: number;
  tone: "brand" | "success" | "pending";
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border p-3 shadow-card sm:p-5",
        tone === "brand" ? "border-transparent bg-brand-gradient text-brand-foreground" : "bg-card",
      )}
    >
      <Icon
        className={cn(
          "size-5",
          tone === "brand" && "text-crimson-light",
          tone === "success" && "text-success",
          tone === "pending" && "text-pending",
        )}
      />
      <div className="mt-3 font-display text-3xl font-semibold leading-none sm:text-4xl">{value}</div>
      <div
        className={cn(
          "mt-1.5 text-[11px] font-medium leading-tight sm:text-sm",
          tone === "brand" ? "text-brand-muted" : "text-muted-foreground",
        )}
      >
        {label}
      </div>
    </div>
  );
}

function MemberDialog({ member, onClose }: { member: MemberRow | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [confirm, setConfirm] = useState<"submission" | "member" | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const s = member?.submission ?? null;
  const [pdf, setPdf] = useState<Blob | null>(null);
  const [pdfError, setPdfError] = useState(false);
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null);

  // Prepare the PDF as soon as the details open, so the download click runs instantly
  // (mobile browsers ignore downloads triggered after a long wait).
  useEffect(() => {
    setPdf(null);
    setPdfError(false);
    setPhotoBlob(null);
    if (!member || !s) return;
    let cancelled = false;
    (async () => {
      try {
        const { data: photo } = await supabase.storage.from(BUCKET).download(s.photo_path);
        if (!cancelled && photo) setPhotoBlob(photo);
        const blob = await buildMemberPdf({
          fullName: s.full_name,
          dateOfBirth: format(parseISO(s.date_of_birth), "d MMMM yyyy"),
          phone: s.phone,
          bloodGroup: s.blood_group,
          nid: s.nid,
          submittedAt: format(parseISO(s.created_at), "d MMM yyyy, h:mm a"),
          photo: photo ? await photo.arrayBuffer() : null,
        });
        if (!cancelled) setPdf(blob);
      } catch {
        if (!cancelled) setPdfError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [member, s]);

  function downloadPdf() {
    if (!member || !pdf) return;
    downloadBlob(pdf, `${member.name.replace(/[^\w\s-]/g, "").replace(/\s+/g, "_")}_BEST29_details.pdf`);
  }

  function fileBase() {
    return (member?.name ?? "member").replace(/[^\w\s-]/g, "").replace(/\s+/g, "_");
  }

  function downloadPhoto() {
    if (!photoBlob) return;
    downloadBlob(photoBlob, `${fileBase()}_BEST29_photo.jpg`);
  }

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["admin", "members"] });
  }

  async function doDelete() {
    if (!member || !confirm) return;
    setBusy(true);
    try {
      if (s) {
        await supabase.storage.from(BUCKET).remove([s.photo_path]);
        const { error } = await supabase.from("submissions").delete().eq("id", s.id);
        if (error) throw error;
      }
      if (confirm === "member") {
        const { error } = await supabase.from("members").delete().eq("id", member.id);
        if (error) throw error;
      }
      toast.success(confirm === "member" ? "Member removed from the list" : "Submission deleted");
      setConfirm(null);
      onClose();
      await refresh();
    } catch {
      toast.error("Could not delete. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Dialog open={!!member} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl sm:max-w-md">
          {member ? (
            <>
              <DialogHeader className="text-left">
                <DialogTitle className="font-display text-xl">{member.name}</DialogTitle>
                <DialogDescription>
                  {s
                    ? `Submitted ${format(parseISO(s.created_at), "d MMM yyyy, h:mm a")}`
                    : "This member hasn't submitted yet."}
                </DialogDescription>
              </DialogHeader>

              {s ? (
                <div className="space-y-4">
                  <div className="mx-auto aspect-[3/4] w-44 overflow-hidden rounded-xl border-2 border-crimson/50 bg-muted shadow-card">
                    {member.photoUrl ? (
                      <img src={member.photoUrl} alt={`Photo of ${s.full_name}`} className="size-full object-cover" />
                    ) : null}
                  </div>
                  <dl className="divide-y rounded-xl border">
                    <Detail label="Full name" value={s.full_name} />
                    <Detail
                      label="Date of birth"
                      value={format(parseISO(s.date_of_birth), "d MMMM yyyy")}
                      icon={CalendarDays}
                    />
                    <Detail label="Phone" value={s.phone} icon={Phone} href={`tel:${s.phone}`} />
                    <Detail label="Blood group" value={s.blood_group ?? "Not provided"} icon={Droplet} />
                    <Detail label="NID number" value={s.nid ?? "Not provided"} icon={IdCard} />
                  </dl>
                </div>
              ) : null}

              <DialogFooter className="flex-col gap-2 sm:flex-col">
                {s ? (
                  <>
                    <Button variant="brand" className="h-11 w-full" onClick={() => setEditing(true)}>
                      <Pencil /> Edit Member Details
                    </Button>
                    <Button variant="outline" className="h-11 w-full" onClick={downloadPhoto} disabled={!photoBlob}>
                      {photoBlob ? <Download /> : <Loader2 className="animate-spin" />}
                      Download Member Photo
                    </Button>
                    <Button variant="crimson" className="h-11 w-full" onClick={downloadPdf} disabled={!pdf}>
                      {pdf || pdfError ? <FileText /> : <Loader2 className="animate-spin" />}
                      {pdfError ? "PDF unavailable" : pdf ? "Download Member Details (PDF)" : "Preparing PDF…"}
                    </Button>
                    <Button
                      variant="outline"
                      className="h-11 w-full text-destructive hover:text-destructive"
                      onClick={() => setConfirm("submission")}
                    >
                      <Trash2 /> Delete Submission
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="outline"
                    className="h-11 w-full text-destructive hover:text-destructive"
                    onClick={() => setConfirm("member")}
                  >
                    <UserMinus /> Remove name from list
                  </Button>
                )}
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {member && s ? (
        <EditSubmissionDialog
          key={s.id + s.photo_path + String(editing)}
          open={editing}
          onOpenChange={setEditing}
          memberName={member.name}
          submission={s}
          photoUrl={member.photoUrl}
          onSaved={refresh}
        />
      ) : null}

      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm === "member" ? "Remove this name?" : "Delete this submission?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === "member"
                ? `${member?.name ?? "This member"} will no longer appear in the member search.`
                : `The photo and details for ${member?.name ?? "this member"} will be permanently deleted. They will be able to submit again.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void doDelete();
              }}
              disabled={busy}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {busy ? <Loader2 className="animate-spin" /> : null} Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

type EditErrors = Partial<Record<"photo" | "fullName" | "dateOfBirth" | "phone" | "bloodGroup" | "nid", string | undefined>>;

function EditSubmissionDialog({
  open,
  onOpenChange,
  memberName,
  submission,
  photoUrl,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  memberName: string;
  submission: Submission;
  photoUrl: string | null;
  onSaved: () => Promise<void>;
}) {
  const save = useServerFn(updateSubmission);
  const fileRef = useRef<HTMLInputElement>(null);
  const [fullName, setFullName] = useState(submission.full_name);
  const [dob, setDob] = useState(submission.date_of_birth);
  const [phone, setPhone] = useState(submission.phone);
  const [bloodGroup, setBloodGroup] = useState<string>(submission.blood_group ?? "");
  const [nid, setNid] = useState(submission.nid ?? "");
  const [newPhoto, setNewPhoto] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<EditErrors>({});
  const today = new Date().toISOString().slice(0, 10);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setProcessing(true);
    try {
      setNewPhoto(await toPassportJpeg(file));
      setErrors((e) => ({ ...e, photo: undefined }));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not use this photo.");
    } finally {
      setProcessing(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function onSave() {
    const parsed = memberInfoSchema.omit({ memberId: true }).safeParse({
      fullName,
      dateOfBirth: dob,
      phone,
      bloodGroup,
      nid,
    });
    if (!parsed.success) {
      const next: EditErrors = {};
      for (const issue of parsed.error.issues) {
        const k = issue.path[0] as keyof EditErrors;
        if (!next[k]) next[k] = issue.message;
      }
      setErrors(next);
      toast.error("Please check the highlighted fields.");
      return;
    }
    setSaving(true);
    try {
      const res = await save({
        data: { submissionId: submission.id, ...parsed.data, ...(newPhoto ? { photo: newPhoto } : {}) },
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      await onSaved();
      toast.success("Member details updated");
      onOpenChange(false);
    } catch {
      toast.error("Could not save the changes. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const shownPhoto = newPhoto ?? photoUrl;

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl sm:max-w-md">
        <DialogHeader className="text-left">
          <DialogTitle className="font-display text-xl">Edit Member Details</DialogTitle>
          <DialogDescription>{memberName} — changes replace the existing submission.</DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div>
            <Label className="text-sm font-semibold">Passport-size photo</Label>
            <div className="mt-2 flex items-center gap-4">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="relative grid aspect-[3/4] w-24 shrink-0 place-items-center overflow-hidden rounded-xl border-2 border-crimson/50 bg-muted"
                aria-label="Replace photo"
              >
                {processing ? (
                  <Loader2 className="size-6 animate-spin text-muted-foreground" />
                ) : shownPhoto ? (
                  <img src={shownPhoto} alt="Member photo" className="size-full object-cover" />
                ) : (
                  <Camera className="size-6 text-muted-foreground" />
                )}
              </button>
              <div className="text-xs leading-relaxed text-muted-foreground">
                <p>{newPhoto ? "New photo selected. It will replace the old one when you save." : "Current photo."}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() => fileRef.current?.click()}
                  disabled={processing || saving}
                >
                  <Camera /> Replace photo
                </Button>
              </div>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              aria-label="Choose replacement photo"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
          </div>

          <EditField label="Full name" htmlFor="edit-fullName" error={errors.fullName}>
            <Input
              id="edit-fullName"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                setErrors((er) => ({ ...er, fullName: undefined }));
              }}
              maxLength={120}
              className="h-11 rounded-xl text-base"
              aria-invalid={!!errors.fullName}
            />
          </EditField>

          <EditField label="Date of birth" htmlFor="edit-dob" error={errors.dateOfBirth}>
            <Input
              id="edit-dob"
              type="date"
              value={dob}
              max={today}
              min="1900-01-01"
              onChange={(e) => {
                setDob(e.target.value);
                setErrors((er) => ({ ...er, dateOfBirth: undefined }));
              }}
              className="h-11 rounded-xl text-base"
              aria-invalid={!!errors.dateOfBirth}
            />
          </EditField>

          <EditField label="Phone number" htmlFor="edit-phone" error={errors.phone}>
            <Input
              id="edit-phone"
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                setErrors((er) => ({ ...er, phone: undefined }));
              }}
              maxLength={20}
              className="h-11 rounded-xl text-base"
              aria-invalid={!!errors.phone}
            />
          </EditField>

          <EditField label="NID number (optional)" htmlFor="edit-nid" error={errors.nid}>
            <div className="flex gap-2">
              <Input
                id="edit-nid"
                inputMode="numeric"
                value={nid}
                onChange={(e) => {
                  setNid(e.target.value);
                  setErrors((er) => ({ ...er, nid: undefined }));
                }}
                placeholder="10, 13 or 17 digits"
                maxLength={17}
                className="h-11 rounded-xl text-base"
                aria-invalid={!!errors.nid}
              />
              {nid ? (
                <Button type="button" variant="outline" className="h-11 shrink-0" onClick={() => setNid("")}>
                  Clear
                </Button>
              ) : null}
            </div>
          </EditField>

          <div>
            <div className="flex items-center justify-between">
              <Label className="text-sm font-semibold">Blood group (optional)</Label>
              {bloodGroup ? (
                <button
                  type="button"
                  onClick={() => setBloodGroup("")}
                  className="text-xs font-medium text-primary underline-offset-4 hover:underline"
                >
                  Clear
                </button>
              ) : (
                <span className="text-xs text-muted-foreground">Not provided</span>
              )}
            </div>
            <div className="mt-2 grid grid-cols-4 gap-2" role="radiogroup" aria-label="Blood group">
              {BLOOD_GROUPS.map((g: BloodGroup) => (
                <button
                  key={g}
                  type="button"
                  role="radio"
                  aria-checked={bloodGroup === g}
                  onClick={() => {
                    setBloodGroup(g);
                    setErrors((e) => ({ ...e, bloodGroup: undefined }));
                  }}
                  className={cn(
                    "flex h-11 items-center justify-center gap-1 rounded-xl border text-sm font-semibold transition-all",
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
            {errors.bloodGroup ? <p className="mt-2 text-xs text-destructive">{errors.bloodGroup}</p> : null}
          </div>
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button variant="crimson" className="h-11 w-full" onClick={onSave} disabled={saving || processing}>
            {saving ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}
            {saving ? "Saving…" : "Save changes"}
          </Button>
          <Button variant="outline" className="h-11 w-full" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EditField({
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

function Detail({
  label,
  value,
  icon: Icon,
  href,
}: {
  label: string;
  value: string;
  icon?: typeof Users;
  href?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <dt className="flex items-center gap-2 text-sm text-muted-foreground">
        {Icon ? <Icon className="size-4 text-crimson" /> : null}
        {label}
      </dt>
      <dd className="text-right text-sm font-semibold">
        {href ? (
          <a href={href} className="text-primary underline-offset-4 hover:underline">
            {value}
          </a>
        ) : (
          value
        )}
      </dd>
    </div>
  );
}

function AddNamesDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    const names = Array.from(
      new Set(
        text
          .split("\n")
          .map((n) => n.trim().replace(/\s+/g, " "))
          .filter((n) => n.length > 0 && n.length <= 120),
      ),
    );
    if (names.length === 0) {
      toast.error("Enter at least one name");
      return;
    }
    setBusy(true);
    const { error } = await supabase
      .from("members")
      .upsert(
        names.map((name) => ({ name })),
        { onConflict: "name", ignoreDuplicates: true },
      );
    setBusy(false);
    if (error) {
      toast.error("Could not add names");
      return;
    }
    toast.success(`${names.length} name${names.length > 1 ? "s" : ""} added`);
    setText("");
    onOpenChange(false);
    await queryClient.invalidateQueries({ queryKey: ["admin", "members"] });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl sm:max-w-md">
        <DialogHeader className="text-left">
          <DialogTitle className="font-display text-xl">Add member names</DialogTitle>
          <DialogDescription>One name per line. Existing names are skipped.</DialogDescription>
        </DialogHeader>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={8}
          placeholder={"Rahim Uddin\nKarima Begum"}
          className="rounded-xl text-base"
        />
        <DialogFooter>
          <Button variant="brand" className="h-11 w-full" onClick={save} disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Plus />} Add names
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MemberPasscodeCard() {
  const getStatus = useServerFn(getMemberPasscodeStatus);
  const save = useServerFn(setMemberPasscode);
  const queryClient = useQueryClient();
  const { data: status } = useQuery({ queryKey: ["admin", "passcode"], queryFn: () => getStatus() });
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSave() {
    const v = value.trim();
    if (v.length < 6) {
      setError("Passcode must be at least 6 characters");
      return;
    }
    setBusy(true);
    try {
      const res = await save({ data: { passcode: v } });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      toast.success(status?.set ? "Member passcode changed" : "Member passcode set");
      setValue("");
      setOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["admin", "passcode"] });
    } catch {
      toast.error("Could not save the passcode. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex items-center gap-3 rounded-2xl border bg-card p-4 shadow-card">
      <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-crimson-soft">
        <KeyRound className="size-5 text-accent-foreground" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold">Member passcode</div>
        <div className="text-xs text-muted-foreground">
          {!status
            ? "Checking…"
            : status.set
              ? `Members can view details with the passcode${status.updatedAt ? ` · changed ${format(parseISO(status.updatedAt), "d MMM yyyy")}` : ""}`
              : "Not set — members can't view details yet"}
        </div>
      </div>
      <Button variant="outline" className="h-10 shrink-0 rounded-xl" onClick={() => setOpen(true)}>
        {status?.set ? "Change" : "Set"}
      </Button>

      <Dialog open={open} onOpenChange={(o) => !busy && setOpen(o)}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader className="text-left">
            <DialogTitle className="font-display text-xl">{status?.set ? "Change member passcode" : "Set member passcode"}</DialogTitle>
            <DialogDescription>
              One shared passcode for all members to view member details. Changing it locks out every phone that used
              the old one.
            </DialogDescription>
          </DialogHeader>
          <div>
            <Label htmlFor="member-passcode" className="text-sm font-semibold">
              New passcode
            </Label>
            <Input
              id="member-passcode"
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setError(null);
              }}
              autoComplete="off"
              maxLength={64}
              placeholder="At least 6 characters"
              className="mt-2 h-11 rounded-xl text-base"
              aria-invalid={!!error}
            />
            {error ? <p className="mt-1.5 text-xs text-destructive">{error}</p> : null}
          </div>
          <DialogFooter>
            <Button variant="crimson" className="h-11 w-full" onClick={onSave} disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <KeyRound />} Save passcode
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
