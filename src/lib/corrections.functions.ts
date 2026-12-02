import { createServerFn } from "@tanstack/react-start";
import { getCookie, setResponseHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { correctionInputSchema, reviewInputSchema, hasCorrectionChanges, snapshotSubmission, type CorrectionDetails, type CorrectionSnapshot } from "@/lib/corrections";
import { decodeJpegDataUrl } from "@/lib/validation";
import { UNLOCK_COOKIE, verifyUnlockToken } from "@/lib/passcode";
import { browserStorageUrl } from "@/lib/storage-url";

export const requestMemberCorrection = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => correctionInputSchema.parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string }> => {
    setResponseHeader("Cache-Control", "no-store");
    const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
    const { data: settings, error: settingsError } = await sb.from("portal_settings").select("member_passcode_hash").eq("id", true).maybeSingle();
    if (settingsError || !(await verifyUnlockToken(getCookie(UNLOCK_COOKIE), settings?.member_passcode_hash ?? null))) {
      return { ok: false, error: "Enter the member passcode again before requesting a correction." };
    }
    const { data: current, error } = await sb.from("submissions").select("*").eq("member_id", data.memberId).maybeSingle();
    if (error || !current) return { ok: false, error: "Only an existing submission can be corrected." };
    const original = snapshotSubmission(current);
    const proposed: CorrectionDetails = { fullName: data.fullName, phone: data.phone, dateOfBirth: data.dateOfBirth, bloodGroup: data.bloodGroup, nid: data.nid };
    if (!hasCorrectionChanges(original, proposed, data.photo)) return { ok: false, error: "No details have changed." };
    if (data.photo && !decodeJpegDataUrl(data.photo)) return { ok: false, error: "Please choose a valid photo." };
    const { error: insertError } = await sb.from("correction_requests").insert({ submission_id: current.id, original, proposed, photo_data: data.photo ?? null });
    if (insertError) return { ok: false, error: insertError.code === "23505" ? "A correction for this member is already awaiting admin review." : "Could not send the correction. Please try again." };
    return { ok: true };
  });

export type CorrectionRequest = {
  id: string; memberName: string; createdAt: string; status: string;
  original: CorrectionSnapshot; proposed: CorrectionDetails; originalPhotoUrl: string | null; proposedPhoto: string | null;
};

export const listCorrectionRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<CorrectionRequest[]> => {
    setResponseHeader("Cache-Control", "no-store");
    const { data: admin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!admin) throw new Error("Administrators only");
    const { data, error } = await context.supabase.from("correction_requests").select("*, submissions(members(name))").order("created_at", { ascending: false });
    if (error) throw new Error("Could not load correction requests.");
    return Promise.all((data ?? []).map(async (r) => {
      const original = r.original as unknown as CorrectionSnapshot;
      const { data: photo } = await context.supabase.storage.from("member-photos").createSignedUrl(original.photoPath, 3600);
      return { id: r.id, memberName: r.submissions?.members?.name ?? original.fullName, createdAt: r.created_at, status: r.status,
        original, proposed: r.proposed as unknown as CorrectionDetails, originalPhotoUrl: photo?.signedUrl ? browserStorageUrl(photo.signedUrl) : null, proposedPhoto: r.photo_data };
    }));
  });

export const reviewMemberCorrection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => reviewInputSchema.parse(input))
  .handler(async ({ context, data }): Promise<{ ok: boolean; error?: string }> => {
    const sb = context.supabase;
    const { data: admin } = await sb.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!admin) throw new Error("Administrators only");
    const { data: request } = await sb.from("correction_requests").select("*, submissions(member_id)").eq("id", data.requestId).maybeSingle();
    if (!request || request.status !== "pending") return { ok: false, error: "This request has already been reviewed or no longer exists." };
    let newPath: string | null = null;
    if (data.approve && request.photo_data) {
      const bytes = decodeJpegDataUrl(request.photo_data);
      if (!bytes || !request.submissions) return { ok: false, error: "The replacement photo is unavailable. Reject this request and ask for a new one." };
      newPath = `${request.submissions.member_id}/${crypto.randomUUID()}.jpg`;
      const { error } = await sb.storage.from("member-photos").upload(newPath, bytes, { contentType: "image/jpeg", upsert: false });
      if (error) return { ok: false, error: "Could not upload the replacement photo." };
    }
    const { error } = await sb.rpc("review_correction", { _request_id: data.requestId, _approve: data.approve, _identity_verified: data.identityVerified, ...(newPath ? { _new_photo_path: newPath } : {}) });
    if (error) {
      if (newPath) await sb.storage.from("member-photos").remove([newPath]);
      return { ok: false, error: error.message.includes("Details changed") ? "The member's details changed after this request. Reject it and ask for a new correction." : "Could not review this request. Refresh and try again." };
    }
    // Keep the previous photo intact; correction approval never deletes existing member photos.
    return { ok: true };
  });