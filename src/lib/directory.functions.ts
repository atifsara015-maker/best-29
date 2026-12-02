import { createServerFn } from "@tanstack/react-start";
import { deleteCookie, getCookie, setCookie, setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { browserStorageUrl } from "@/lib/storage-url";
import {
  createUnlockToken,
  PASSCODE_MAX,
  UNLOCK_COOKIE,
  UNLOCK_DAYS,
  verifyPasscode,
  verifyUnlockToken,
} from "@/lib/passcode";

export type DirectoryMember = {
  id: string;
  name: string;
  details: {
    fullName: string;
    dateOfBirth: string;
    phone: string;
    bloodGroup: string | null;
    nid: string | null;
    photoUrl: string | null;
  } | null;
};

export type DirectoryResult =
  | { unlocked: false; configured: boolean }
  | { unlocked: true; members: DirectoryMember[] };

async function loadPasscodeHash(): Promise<string | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("portal_settings").select("member_passcode_hash").eq("id", true).maybeSingle();
  return data?.member_passcode_hash ?? null;
}

/**
 * Read-only member directory. Returns details only when this browser holds a valid unlock
 * cookie for the current Member Passcode; otherwise nothing but the locked state.
 */
export const getMemberDirectory = createServerFn({ method: "GET" }).handler(async (): Promise<DirectoryResult> => {
  setResponseHeader("Cache-Control", "no-store");
  const hash = await loadPasscodeHash();
  if (!(await verifyUnlockToken(getCookie(UNLOCK_COOKIE), hash))) {
    return { unlocked: false, configured: !!hash };
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("members")
    .select("id, name, submissions(full_name, date_of_birth, phone, blood_group, nid, photo_path)")
    .order("name");
  if (error) throw new Error("Could not load member details. Please try again.");

  type Row = { full_name: string; date_of_birth: string; phone: string; blood_group: string | null; nid: string | null; photo_path: string };
  const rows = (data ?? []).map((m) => {
    const s = m.submissions as Row | Row[] | null;
    return { id: m.id, name: m.name, sub: Array.isArray(s) ? (s[0] ?? null) : s };
  });
  const paths = rows.flatMap((r) => (r.sub ? [r.sub.photo_path] : []));
  const urls = new Map<string, string>();
  if (paths.length > 0) {
    const { data: signed } = await supabaseAdmin.storage.from("member-photos").createSignedUrls(paths, 3600);
    for (const s of signed ?? []) if (s.path && s.signedUrl) urls.set(s.path, browserStorageUrl(s.signedUrl));
  }
  return {
    unlocked: true,
    members: rows.map((r) => ({
      id: r.id,
      name: r.name,
      details: r.sub
        ? {
            fullName: r.sub.full_name,
            dateOfBirth: r.sub.date_of_birth,
            phone: r.sub.phone,
            bloodGroup: r.sub.blood_group,
            nid: r.sub.nid,
            photoUrl: urls.get(r.sub.photo_path) ?? null,
          }
        : null,
    })),
  };
});

export const unlockMemberDirectory = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ passcode: z.string().min(1).max(PASSCODE_MAX) }).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string }> => {
    const hash = await loadPasscodeHash();
    if (!hash) return { ok: false, error: "Member viewing hasn't been set up yet. Please ask a Best29 admin." };
    if (!(await verifyPasscode(data.passcode.trim(), hash))) {
      return { ok: false, error: "Incorrect passcode. Please try again." };
    }
    const maxAge = UNLOCK_DAYS * 24 * 60 * 60;
    setCookie(UNLOCK_COOKIE, await createUnlockToken(hash, Date.now() + maxAge * 1000), {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge,
    });
    return { ok: true };
  });

export const lockMemberDirectory = createServerFn({ method: "POST" }).handler(async () => {
  deleteCookie(UNLOCK_COOKIE, { path: "/" });
  return { ok: true };
});
