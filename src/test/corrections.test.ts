import { describe, expect, it } from "vitest";
import { correctionInputSchema, hasCorrectionChanges, reviewInputSchema, snapshotSubmission } from "@/lib/corrections";
import { createUnlockToken, verifyUnlockToken, hashPasscode, verifyPasscode } from "@/lib/passcode";

const original = snapshotSubmission({ full_name: "Test Member", phone: "01712345678", date_of_birth: "2000-01-01", blood_group: null, nid: null, photo_path: "member/original.jpg" });
describe("admin-approved corrections", () => {
  it("does not authorize approval without identity verification", () => {
    expect(reviewInputSchema.safeParse({ requestId: "11111111-1111-4111-8111-111111111111", approve: true, identityVerified: false }).success).toBe(false);
  });
  it("allows rejection without identity confirmation", () => {
    expect(reviewInputSchema.safeParse({ requestId: "11111111-1111-4111-8111-111111111111", approve: false, identityVerified: false }).success).toBe(true);
  });
  it("requires an existing member identifier and preserves optional fields", () => {
    expect(correctionInputSchema.safeParse({ ...original, memberId: "invalid" }).success).toBe(false);
    expect(correctionInputSchema.parse({ ...original, memberId: "11111111-1111-4111-8111-111111111111", nid: "", bloodGroup: "" }).nid).toBeNull();
  });
  it("rejects an unchanged request but recognizes a new photo or phone", () => {
    expect(hasCorrectionChanges(original, original)).toBe(false);
    expect(hasCorrectionChanges(original, { ...original, phone: "01812345678" })).toBe(true);
    expect(hasCorrectionChanges(original, original, "new-photo")).toBe(true);
  });
});
describe("shared member passcode", () => {
  it("accepts only the correct shared passcode", async () => {
    const hash = await hashPasscode("test-shared-passcode");
    expect(await verifyPasscode("test-shared-passcode", hash)).toBe(true);
    expect(await verifyPasscode("wrong-passcode", hash)).toBe(false);
  });
  it("requires a valid, unexpired token tied to the current passcode", async () => {
    const token = await createUnlockToken("hash-one", 2000);
    expect(await verifyUnlockToken(undefined, "hash-one", 1000)).toBe(false);
    expect(await verifyUnlockToken(token, "hash-one", 1000)).toBe(true);
    expect(await verifyUnlockToken(token, "hash-two", 1000)).toBe(false);
    expect(await verifyUnlockToken(token, "hash-one", 2000)).toBe(false);
  });
});