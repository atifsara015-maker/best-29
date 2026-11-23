import { z } from "zod";

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];

export const PHOTO_PREFIX = "data:image/jpeg;base64,";
/** Max encoded photo payload (~2 MB of image data). */
export const MAX_PHOTO_CHARS = 2_800_000;

export const NID_PATTERN = /^(\d{10}|\d{13}|\d{17})$/;
export const NID_MESSAGE = "NID must be exactly 10, 13 or 17 digits (numbers only)";

function isValidPastDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return false;
  if (d.toISOString().slice(0, 10) !== value) return false;
  return d.getUTCFullYear() >= 1900 && d.getTime() <= Date.now();
}

export const memberInfoSchema = z.object({
  memberId: z.string().uuid({ message: "Please select your name" }),
  fullName: z
    .string()
    .trim()
    .min(2, { message: "Enter your full name" })
    .max(120, { message: "Name is too long" }),
  dateOfBirth: z.string().refine(isValidPastDate, { message: "Enter a valid date of birth" }),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s-]/g, ""))
    .refine((v) => /^\+?\d{7,15}$/.test(v), { message: "Enter a valid phone number" }),
  /** Optional: blank / missing is stored as "not provided". */
  bloodGroup: z
    .union([z.enum(BLOOD_GROUPS, { errorMap: () => ({ message: "Select a valid blood group" }) }), z.literal(""), z.null()])
    .optional()
    .transform((v): BloodGroup | null => (v ? v : null)),
  /** Optional Bangladesh NID: blank is allowed; if given, exactly 10, 13 or 17 digits. */
  nid: z
    .string()
    .max(40, { message: NID_MESSAGE })
    .nullable()
    .optional()
    .transform((v) => {
      const t = (v ?? "").trim();
      return t === "" ? null : t;
    })
    .refine((v) => v === null || NID_PATTERN.test(v), { message: NID_MESSAGE }),
});

const photoSchema = z
  .string()
  .startsWith(PHOTO_PREFIX, { message: "Please upload a passport-size photo" })
  .max(MAX_PHOTO_CHARS, { message: "Photo is too large" });

export const submissionSchema = memberInfoSchema.extend({
  photo: photoSchema,
});

/** Admin edit of an existing submission. The member it belongs to can never change; photo is optional. */
export const submissionEditSchema = memberInfoSchema.omit({ memberId: true }).extend({
  submissionId: z.string().uuid(),
  photo: photoSchema.optional(),
});

/** Decodes a JPEG data URL into bytes, or null when it is not a real JPEG image. */
export function decodeJpegDataUrl(dataUrl: string): Uint8Array | null {
  if (!dataUrl.startsWith(PHOTO_PREFIX)) return null;
  let bytes: Uint8Array;
  try {
    const bin = atob(dataUrl.slice(PHOTO_PREFIX.length));
    bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
  if (bytes.length < 1000 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  return bytes;
}

export type SubmissionInput = z.input<typeof submissionSchema>;

export const adminCredentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email({ message: "Enter a valid email" }).max(255),
  password: z
    .string()
    .min(8, { message: "Password must be at least 8 characters" })
    .max(72, { message: "Password is too long" }),
});
