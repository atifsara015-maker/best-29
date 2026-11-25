import { useState } from "react";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Check, Loader2, X, ClipboardCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { listCorrectionRequests, reviewMemberCorrection, type CorrectionRequest } from "@/lib/corrections.functions";
import type { CorrectionDetails } from "@/lib/corrections";

export const correctionsQuery = queryOptions({ queryKey: ["admin", "corrections"], queryFn: () => listCorrectionRequests() });

export function AdminCorrections() {
  const { data } = useSuspenseQuery(correctionsQuery);
  const [open, setOpen] = useState<CorrectionRequest | null>(null);
  const pending = data.filter((r) => r.status === "pending");
  return <section className="border-y py-5">
    <h2 className="flex items-center gap-2 text-lg font-semibold"><ClipboardCheck className="size-5 text-primary" /> Correction requests ({pending.length})</h2>
    {data.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">No correction requests.</p> : <ul className="mt-3 divide-y">
      {data.map((r) => <li key={r.id} className="flex items-center justify-between gap-3 py-3">
        <div className="min-w-0"><p className="break-words font-medium">{r.memberName}</p><p className="text-xs capitalize text-muted-foreground">{r.status} · {new Date(r.createdAt).toLocaleDateString()}</p></div>
        <Button variant="outline" onClick={() => setOpen(r)}>{r.status === "pending" ? "Review" : "View"}</Button>
      </li>)}
    </ul>}
    {open ? <ReviewDialog key={open.id} request={open} onClose={() => setOpen(null)} /> : null}
  </section>;
}

const fields: [keyof CorrectionDetails, string][] = [["fullName", "Full name"], ["phone", "Phone number"], ["dateOfBirth", "Date of birth"], ["nid", "NID number"], ["bloodGroup", "Blood group"]];
function ReviewDialog({ request, onClose }: { request: CorrectionRequest; onClose: () => void }) {
  const review = useServerFn(reviewMemberCorrection);
  const queryClient = useQueryClient();
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function decide(approve: boolean) {
    setBusy(true); setError(null);
    try {
      const result = await review({ data: { requestId: request.id, approve, identityVerified: verified } });
      if (!result.ok) { setError(result.error ?? "Could not review the request."); return; }
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["admin", "corrections"] }), queryClient.invalidateQueries({ queryKey: ["admin", "members"] }), queryClient.invalidateQueries({ queryKey: ["member-directory"] })]);
      toast.success(approve ? "Correction approved. Existing submission updated." : "Correction rejected. Member details unchanged."); onClose();
    } catch { setError("Could not review the request. Please try again."); }
    finally { setBusy(false); }
  }
  return <Dialog open onOpenChange={(o) => !o && !busy && onClose()}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
    <DialogHeader className="text-left"><DialogTitle>Correction review — {request.memberName}</DialogTitle><DialogDescription>{request.status === "pending" ? "Confirm the requester on the original phone before approving any changes." : `This request was ${request.status}.`}</DialogDescription></DialogHeader>
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3 text-sm">
      <h3 className="font-semibold">Original information</h3><h3 className="font-semibold">Requested information</h3>
      <div className="aspect-[3/4] w-28 max-w-full overflow-hidden bg-muted">{request.originalPhotoUrl ? <img src={request.originalPhotoUrl} alt="Original photo" className="size-full object-cover" /> : null}</div>
      <div className="aspect-[3/4] w-28 max-w-full overflow-hidden bg-muted">{request.proposedPhoto || request.originalPhotoUrl ? <img src={request.proposedPhoto ?? request.originalPhotoUrl ?? ""} alt="Requested photo" className="size-full object-cover" /> : null}</div>
      {fields.map(([key, label]) => <div key={key} className="col-span-2 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3 border-t pt-3">
        <div><p className="text-xs text-muted-foreground">{label}</p><p className="break-words">{request.original[key] ?? "Not provided"}</p></div>
        <div><p className="text-xs text-muted-foreground">{label}</p><p className={`break-words ${request.original[key] !== request.proposed[key] ? "font-semibold text-primary" : ""}`}>{request.proposed[key] ?? "Not provided"}</p></div>
      </div>)}
    </div>
    {request.status === "pending" ? <>
      <Label className="flex items-start gap-2"><input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} className="mt-1" />I contacted the member using the original phone number ({request.original.phone}) and confirmed this is their own correction.</Label>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      <div className="flex gap-3"><Button variant="outline" className="flex-1" disabled={busy} onClick={() => decide(false)}><X /> Reject</Button><Button variant="brand" className="flex-1" disabled={busy || !verified} onClick={() => decide(true)}>{busy ? <Loader2 className="animate-spin" /> : <Check />} Approve</Button></div>
    </> : null}
  </DialogContent></Dialog>;
}