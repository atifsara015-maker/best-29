import { z } from "zod";

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];

export const PHOTO_PREFIX = "data:image/jpeg;base64,";
/** Max encoded photo payload (~2 MB of image data). */
export const MAX_PHOTO_CHARS = 2_800_000;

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
  bloodGroup: z.enum(BLOOD_GROUPS, { errorMap: () => ({ message: "Select your blood group" }) }),
});

export const submissionSchema = memberInfoSchema.extend({
  photo: z
    .string()
    .startsWith(PHOTO_PREFIX, { message: "Please upload a passport-size photo" })
    .max(MAX_PHOTO_CHARS, { message: "Photo is too large" }),
});

export type SubmissionInput = z.input<typeof submissionSchema>;

export const adminCredentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email({ message: "Enter a valid email" }).max(255),
  password: z
    .string()
    .min(8, { message: "Password must be at least 8 characters" })
    .max(72, { message: "Password is too long" }),
});
