import { z } from "zod";
import { memberInfoSchema, submissionEditSchema } from "@/lib/validation";

export const correctionInputSchema = memberInfoSchema.extend({
  photo: submissionEditSchema.shape.photo,
});
export const reviewInputSchema = z.object({
  requestId: z.string().uuid(),
  approve: z.boolean(),
  identityVerified: z.boolean(),
}).refine((v) => !v.approve || v.identityVerified, {
  message: "Confirm the requester's identity using the original phone number before approving.",
});

export type CorrectionDetails = {
  fullName: string;
  dateOfBirth: string;
  phone: string;
  bloodGroup: string | null;
  nid: string | null;
};
export type CorrectionSnapshot = CorrectionDetails & { photoPath: string };
export function snapshotSubmission(s: {
  full_name: string; date_of_birth: string; phone: string;
  blood_group: string | null; nid: string | null; photo_path: string;
}): CorrectionSnapshot {
  return { fullName: s.full_name, dateOfBirth: s.date_of_birth, phone: s.phone,
    bloodGroup: s.blood_group, nid: s.nid, photoPath: s.photo_path };
}

export function hasCorrectionChanges(original: CorrectionSnapshot, proposed: CorrectionDetails, photo?: string) {
  return !!photo || original.fullName !== proposed.fullName || original.phone !== proposed.phone ||
    original.dateOfBirth !== proposed.dateOfBirth || original.bloodGroup !== proposed.bloodGroup || original.nid !== proposed.nid;
}