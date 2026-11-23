import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { adminCredentialsSchema, PHOTO_PREFIX, submissionSchema } from "@/lib/validation";

export type RosterEntry = { id: string; name: string; submitted: boolean };

/** Public roster: names and submitted flag only. Never returns submission details. */
export const getRoster = createServerFn({ method: "GET" }).handler(async (): Promise<RosterEntry[]> => {
  const url = process.env["SUPABASE_URL"]!;
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  const client = createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
  const { data, error } = await client.rpc("get_roster");
  if (error) {
    console.error("get_roster failed", error);
    throw new Error("Could not load the member list. Please try again.");
  }
  return (data ?? []).map((r) => ({ id: r.id, name: r.name, submitted: r.submitted }));
});

export type SubmitResult = { ok: true } | { ok: false; error: string };

export const submitMemberInfo = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => submissionSchema.parse(input))
  .handler(async ({ data }): Promise<SubmitResult> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: member } = await supabaseAdmin
      .from("members")
      .select("id")
      .eq("id", data.memberId)
      .maybeSingle();
    if (!member) return { ok: false, error: "This name is not on the member list." };

    const { data: existing } = await supabaseAdmin
      .from("submissions")
      .select("id")
      .eq("member_id", data.memberId)
      .maybeSingle();
    if (existing) return { ok: false, error: "Information for this member has already been submitted." };

    let bytes: Uint8Array;
    try {
      const bin = atob(data.photo.slice(PHOTO_PREFIX.length));
      bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    } catch {
      return { ok: false, error: "The photo could not be read. Please choose another one." };
    }
    // JPEG magic bytes
    if (bytes.length < 1000 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
      return { ok: false, error: "The photo could not be read. Please choose another one." };
    }

    const path = `${data.memberId}/${crypto.randomUUID()}.jpg`;
    const { error: uploadError } = await supabaseAdmin.storage
      .from("member-photos")
      .upload(path, bytes, { contentType: "image/jpeg", upsert: false });
    if (uploadError) {
      console.error("photo upload failed", uploadError);
      return { ok: false, error: "Photo upload failed. Please try again." };
    }

    const { error: insertError } = await supabaseAdmin.from("submissions").insert({
      member_id: data.memberId,
      full_name: data.fullName,
      date_of_birth: data.dateOfBirth,
      phone: data.phone,
      blood_group: data.bloodGroup,
      nid: data.nid,
      photo_path: path,
    });
    if (insertError) {
      await supabaseAdmin.storage.from("member-photos").remove([path]);
      if (insertError.code === "23505") {
        return { ok: false, error: "Information for this member has already been submitted." };
      }
      console.error("submission insert failed", insertError);
      return { ok: false, error: "Could not save your information. Please try again." };
    }
    return { ok: true };
  });

/** True when no administrator exists yet, so the first-admin setup is available. */
export const getSetupStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { count, error } = await supabaseAdmin
    .from("user_roles")
    .select("id", { count: "exact", head: true })
    .eq("role", "admin");
  if (error) return { needsSetup: false };
  return { needsSetup: (count ?? 0) === 0 };
});

export const createFirstAdmin = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => adminCredentialsSchema.parse(input))
  .handler(async ({ data }): Promise<SubmitResult> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count } = await supabaseAdmin
      .from("user_roles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin");
    if ((count ?? 0) > 0) return { ok: false, error: "An administrator already exists. Please sign in." };

    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
    });
    if (error || !created.user) {
      return { ok: false, error: error?.message ?? "Could not create the administrator." };
    }
    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: created.user.id, role: "admin" });
    if (roleError) {
      await supabaseAdmin.auth.admin.deleteUser(created.user.id);
      return { ok: false, error: "Could not create the administrator." };
    }
    return { ok: true };
  });
