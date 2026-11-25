import { useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { correctionInputSchema } from "@/lib/corrections";
import { requestMemberCorrection } from "@/lib/corrections.functions";
import type { DirectoryMember } from "@/lib/directory.functions";
import { BLOOD_GROUPS } from "@/lib/validation";
import { toPassportJpeg } from "@/lib/photo";

export function CorrectionRequestDialog({ member, onClose }: { member: DirectoryMember; onClose: () => void }) {
  const send = useServerFn(requestMemberCorrection);
  const [fullName, setFullName] = useState(member.details?.fullName ?? "");
  const [phone, setPhone] = useState(member.details?.phone ?? "");
  const [dob, setDob] = useState(member.details?.dateOfBirth ?? "");
  const [nid, setNid] = useState(member.details?.nid ?? "");
  const [blood, setBlood] = useState(member.details?.bloodGroup ?? "");
  const [photo, setPhoto] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [own, setOwn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!own) { setError("Confirm that you are requesting a correction to your own details."); return; }
    const parsed = correctionInputSchema.safeParse({ memberId: member.id, fullName, phone, dateOfBirth: dob, nid, bloodGroup: blood, ...(photo ? { photo } : {}) });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Check your details."); return; }
    setBusy(true); setError(null);
    try {
      const result = await send({ data: parsed.data });
      if (!result.ok) { setError(result.error ?? "Could not send the correction."); return; }
      toast.success("Correction sent for admin review. Your existing details have not changed.");
      onClose();
    } catch { setError("Could not send the correction. Please try again."); }
    finally { setBusy(false); }
  }
  return <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
      <DialogHeader className="text-left">
        <DialogTitle>Request a correction — {member.name}</DialogTitle>
        <DialogDescription>Only request changes to your own details. An admin must confirm your identity using the phone number currently on file before approval.</DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="space-y-4">
        <div><Label htmlFor="correction-photo">Replacement photo (optional)</Label><Input id="correction-photo" type="file" accept="image/*" disabled={processing || busy} onChange={async (e) => {
          const file = e.target.files?.[0]; if (!file) return;
          setProcessing(true);
          try { setPhoto(await toPassportJpeg(file)); } catch { setError("Could not process that photo."); } finally { setProcessing(false); }
        }} />{photo ? <img src={photo} alt="Proposed replacement photo" className="mx-auto mt-2 aspect-[3/4] w-24 object-cover" /> : null}</div>
        <div><Label htmlFor="correction-name">Full name</Label><Input id="correction-name" value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={120} /></div>
        <div><Label htmlFor="correction-phone">Phone number</Label><Input id="correction-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
        <div><Label htmlFor="correction-dob">Date of birth</Label><Input id="correction-dob" type="date" value={dob} onChange={(e) => setDob(e.target.value)} /></div>
        <div><Label htmlFor="correction-nid">NID number (optional)</Label><Input id="correction-nid" inputMode="numeric" value={nid} onChange={(e) => setNid(e.target.value)} maxLength={17} /></div>
        <fieldset><legend className="text-sm font-medium">Blood group (optional)</legend><div className="mt-2 flex flex-wrap gap-2">
          {["", ...BLOOD_GROUPS].map((v) => <Button key={v} type="button" size="sm" variant={blood === v ? "brand" : "outline"} aria-pressed={blood === v} onClick={() => setBlood(v)}>{v || "Not provided"}</Button>)}
        </div></fieldset>
        <Label className="flex items-start gap-2"><input type="checkbox" checked={own} onChange={(e) => setOwn(e.target.checked)} className="mt-1" />These are my own details.</Label>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        <Button type="submit" variant="brand" className="w-full" disabled={busy || processing || !own}>{busy || processing ? <Loader2 className="animate-spin" /> : <Send />} Send correction request</Button>
      </form>
    </DialogContent>
  </Dialog>;
}