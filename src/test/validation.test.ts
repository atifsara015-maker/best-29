import { describe, expect, it } from "vitest";
import { BLOOD_GROUPS, decodeJpegDataUrl, memberInfoSchema, submissionEditSchema, submissionSchema } from "@/lib/validation";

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

describe("optional NID and blood group", () => {
  it("accepts a submission with no blood group and no NID", () => {
    const ok = memberInfoSchema.parse({ ...base, bloodGroup: "", nid: "" });
    expect(ok.bloodGroup).toBeNull();
    expect(ok.nid).toBeNull();
    const omitted = memberInfoSchema.parse({ memberId: base.memberId, fullName: "A B", dateOfBirth: "1995-04-12", phone: "01712345678" });
    expect(omitted.bloodGroup).toBeNull();
    expect(omitted.nid).toBeNull();
  });

  it("accepts NIDs of exactly 10, 13 or 17 digits", () => {
    for (const nid of ["1234567890", "1234567890123", "12345678901234567"]) {
      expect(memberInfoSchema.parse({ ...base, nid }).nid).toBe(nid);
    }
  });

  it("rejects NIDs of any other length or with non-digits", () => {
    for (const nid of ["123456789", "12345678901", "123456789012", "1234567890123456", "123456789012345678", "12345abcde", "12345 67890", "+1234567890"]) {
      expect(memberInfoSchema.safeParse({ ...base, nid }).success).toBe(false);
    }
  });

  it("admins can clear NID and blood group in an edit", () => {
    const parsed = submissionEditSchema.parse({
      submissionId: "0d6e9b2a-6c1f-4a3e-8b7d-2f4e6a8c0b1d",
      fullName: "Nusrat Jahan",
      dateOfBirth: "1995-04-12",
      phone: "+880 1712-345678",
      bloodGroup: "",
      nid: "",
    });
    expect(parsed.bloodGroup).toBeNull();
    expect(parsed.nid).toBeNull();
  });
});

describe("admin edit rules", () => {
  const edit = {
    submissionId: "0d6e9b2a-6c1f-4a3e-8b7d-2f4e6a8c0b1d",
    fullName: "Nusrat Jahan",
    dateOfBirth: "1995-04-12",
    phone: "+880 1712-345678",
    bloodGroup: "O+",
  };

  it("edits target an existing submission and cannot move it to another member", () => {
    expect(submissionEditSchema.safeParse({ ...edit, submissionId: "nope" }).success).toBe(false);
    const parsed = submissionEditSchema.parse({ ...edit, memberId: base.memberId });
    expect("memberId" in parsed).toBe(false);
  });

  it("keeps the current photo when no new one is given, and only accepts JPEG replacements", () => {
    expect(submissionEditSchema.safeParse(edit).success).toBe(true);
    expect(submissionEditSchema.safeParse({ ...edit, photo: "data:image/png;base64,AAAA" }).success).toBe(false);
  });

  it("rejects replacement data that is not a real JPEG", () => {
    expect(decodeJpegDataUrl("data:image/jpeg;base64,AAAA")).toBeNull();
    const fakeJpeg = new Uint8Array(2000);
    fakeJpeg[0] = 0xff;
    fakeJpeg[1] = 0xd8;
    const b64 = btoa(String.fromCharCode(...fakeJpeg));
    expect(decodeJpegDataUrl(`data:image/jpeg;base64,${b64}`)?.length).toBe(2000);
  });
});

describe("shared member passcode", () => {
  it("accepts only the correct passcode", async () => {
    const { hashPasscode, verifyPasscode } = await import("@/lib/passcode");
    const stored = await hashPasscode("miazi2026");
    expect(stored).not.toContain("miazi2026");
    expect(await verifyPasscode("miazi2026", stored)).toBe(true);
    expect(await verifyPasscode("miazi2025", stored)).toBe(false);
  });

  it("unlock lasts 7 days and ends when the passcode is changed", async () => {
    const { hashPasscode, createUnlockToken, verifyUnlockToken, UNLOCK_DAYS } = await import("@/lib/passcode");
    expect(UNLOCK_DAYS).toBe(7);
    const oldHash = await hashPasscode("first-code");
    const now = Date.now();
    const token = await createUnlockToken(oldHash, now + 7 * 86_400_000);
    expect(await verifyUnlockToken(token, oldHash, now)).toBe(true);
    expect(await verifyUnlockToken(token, oldHash, now + 8 * 86_400_000)).toBe(false);
    const newHash = await hashPasscode("second-code");
    expect(await verifyUnlockToken(token, newHash, now)).toBe(false);
    expect(await verifyUnlockToken(`${now + 1000}.forged`, oldHash, now)).toBe(false);
  });
});
