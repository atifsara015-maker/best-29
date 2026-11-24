import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { adminCredentialsSchema, decodeJpegDataUrl, submissionEditSchema } from "@/lib/validation";
import { hashPasscode, PASSCODE_MAX, PASSCODE_MIN } from "@/lib/passcode";

async function assertAdmin(context: { supabase: SupabaseClient<Database>; userId: string }) {
  const { data, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (error || !data) throw new Error("Forbidden: administrators only");
}

export type AdminAccount = { userId: string; email: string; addedAt: string; isYou: boolean };

export const listAdmins = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AdminAccount[]> => {
    await assertAdmin(context);
    const { data: roles, error } = await context.supabase
      .from("user_roles")
      .select("user_id, created_at")
      .eq("role", "admin")
      .order("created_at");
    if (error) throw new Error("Could not load administrators");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result: AdminAccount[] = [];
    for (const r of roles ?? []) {
      const { data } = await supabaseAdmin.auth.admin.getUserById(r.user_id);
      result.push({
        userId: r.user_id,
        email: data.user?.email ?? "(unknown)",
        addedAt: r.created_at,
        isYou: r.user_id === context.userId,
      });
    }
    return result;
  });

export const addAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => adminCredentialsSchema.parse(input))
  .handler(async ({ data, context }): Promise<{ ok: true } | { ok: false; error: string }> => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let userId: string | undefined;
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
    });
    if (created?.user) {
      userId = created.user.id;
    } else if (error && /already/i.test(error.message)) {
      const { data: list } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      userId = list?.users.find((u) => u.email?.toLowerCase() === data.email)?.id;
    }
    if (!userId) return { ok: false, error: error?.message ?? "Could not create this administrator." };

    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .upsert({ user_id: userId, role: "admin" }, { onConflict: "user_id,role", ignoreDuplicates: true });
    if (roleError) return { ok: false, error: "Could not grant admin access." };
    return { ok: true };
  });

export const removeAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ userId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }): Promise<{ ok: true } | { ok: false; error: string }> => {
    await assertAdmin(context);
    if (data.userId === context.userId) {
      return { ok: false, error: "You cannot remove your own admin account." };
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count } = await supabaseAdmin
      .from("user_roles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin");
    if ((count ?? 0) <= 1) return { ok: false, error: "At least one administrator must remain." };
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (error) return { ok: false, error: "Could not remove this administrator." };
    return { ok: true };
  });

const PHOTO_BUCKET = "member-photos";

/**
 * Admin-only edit of an existing submission. Always an in-place UPDATE of the same row
 * (the database also locks member_id/created_at), so no duplicate is ever created.
 * Runs as the signed-in admin, so the admin-only database and storage rules apply too.
 */
export const updateSubmission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => submissionEditSchema.parse(input))
  .handler(async ({ data, context }): Promise<{ ok: true } | { ok: false; error: string }> => {
    await assertAdmin(context);
    const sb = context.supabase;

    const { data: current, error: readError } = await sb
      .from("submissions")
      .select("id, member_id, photo_path")
      .eq("id", data.submissionId)
      .maybeSingle();
    if (readError || !current) return { ok: false, error: "This submission no longer exists." };

    let newPath: string | null = null;
    if (data.photo) {
      const bytes = decodeJpegDataUrl(data.photo);
      if (!bytes) return { ok: false, error: "The photo could not be read. Please choose another one." };
      newPath = `${current.member_id}/${crypto.randomUUID()}.jpg`;
      const { error: uploadError } = await sb.storage
        .from(PHOTO_BUCKET)
        .upload(newPath, bytes, { contentType: "image/jpeg", upsert: false });
      if (uploadError) {
        console.error("admin photo upload failed", uploadError);
        return { ok: false, error: "Photo upload failed. Please try again." };
      }
    }

    const { data: updated, error: updateError } = await sb
      .from("submissions")
      .update({
        full_name: data.fullName,
        date_of_birth: data.dateOfBirth,
        phone: data.phone,
        blood_group: data.bloodGroup,
        nid: data.nid,
        ...(newPath ? { photo_path: newPath } : {}),
      })
      .eq("id", current.id)
      .select("id");
    if (updateError || !updated || updated.length !== 1) {
      if (newPath) await sb.storage.from(PHOTO_BUCKET).remove([newPath]);
      console.error("submission update failed", updateError);
      return { ok: false, error: "Could not save the changes. Please try again." };
    }

    if (newPath && current.photo_path !== newPath) {
      await sb.storage.from(PHOTO_BUCKET).remove([current.photo_path]);
    }
    return { ok: true };
  });

const passcodeInputSchema = z.object({
  passcode: z
    .string()
    .trim()
    .min(PASSCODE_MIN, { message: `Passcode must be at least ${PASSCODE_MIN} characters` })
    .max(PASSCODE_MAX, { message: "Passcode is too long" }),
});

/** Whether the shared Member Passcode is set (never returns the passcode or its hash). */
export const getMemberPasscodeStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ set: boolean; updatedAt: string | null }> => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("portal_settings")
      .select("member_passcode_hash, passcode_updated_at")
      .eq("id", true)
      .maybeSingle();
    return { set: !!data?.member_passcode_hash, updatedAt: data?.passcode_updated_at ?? null };
  });

/** Sets or changes the shared Member Passcode. Changing it signs out every device that used the old one. */
export const setMemberPasscode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => passcodeInputSchema.parse(input))
  .handler(async ({ data, context }): Promise<{ ok: true } | { ok: false; error: string }> => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("portal_settings").upsert({
      id: true,
      member_passcode_hash: await hashPasscode(data.passcode),
      passcode_updated_at: new Date().toISOString(),
      passcode_updated_by: context.userId,
    });
    if (error) {
      console.error("set passcode failed", error);
      return { ok: false, error: "Could not save the passcode. Please try again." };
    }
    return { ok: true };
  });
