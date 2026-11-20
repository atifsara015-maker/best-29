import { describe, expect, it } from "vitest";
import { BLOOD_GROUPS, memberInfoSchema, submissionSchema } from "@/lib/validation";

const base = {
  memberId: "6f1c2a7e-2b1d-4c1e-9d6a-0f1e2d3c4b5a",
  fullName: "Nusrat Jahan",
  dateOfBirth: "1995-04-12",
  phone: "+880 1712-345678",
  bloodGroup: "O+",
};

describe("member form rules", () => {
  it("offers exactly the eight blood groups", () => {
    expect(BLOOD_GROUPS).toEqual(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]);
    expect(memberInfoSchema.safeParse({ ...base, bloodGroup: "C+" }).success).toBe(false);
  });

  it("rejects a date of birth in the future", () => {
    const next = new Date();
    next.setUTCFullYear(next.getUTCFullYear() + 1);
    const future = next.toISOString().slice(0, 10);
    expect(memberInfoSchema.safeParse({ ...base, dateOfBirth: future }).success).toBe(false);
  });

  it("normalises phone numbers and rejects short ones", () => {
    const ok = memberInfoSchema.parse(base);
    expect(ok.phone).toBe("+8801712345678");
    expect(memberInfoSchema.safeParse({ ...base, phone: "12345" }).success).toBe(false);
  });

  it("requires a JPEG photo with the submission", () => {
    expect(submissionSchema.safeParse(base).success).toBe(false);
    expect(submissionSchema.safeParse({ ...base, photo: "data:image/png;base64,AAAA" }).success).toBe(false);
    expect(submissionSchema.safeParse({ ...base, photo: "data:image/jpeg;base64,AAAA" }).success).toBe(true);
  });
});
