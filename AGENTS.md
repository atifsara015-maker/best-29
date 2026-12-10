<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

<!-- AGENT-MEMORY:BEGIN -->
## Architecture rules
- Member submissions go through the `submitMemberInfo` server function (validated with zod, writes via service role); there is no anon insert/select policy on `submissions` or storage, so private data never reaches public clients.
- The public portal reads names only via the `get_roster()` security-definer RPC (id, name, submitted flag); never expose `members`/`submissions` tables to `anon`.
- Admin access = row in `public.user_roles` with role `admin`, checked by `has_role()` in RLS and in `/_authenticated/admin` beforeLoad; admin-account management uses `requireSupabaseAuth` server functions that re-check the role before using the service-role client.
- Public sign-up is disabled; admin accounts are created only by the first-admin setup (allowed only while zero admins exist) or by an existing admin.
- Photos are cropped/compressed client-side to 600x800 JPEG and stored in the private `member-photos` bucket; admins view them via signed URLs.
- The official logo URL lives only in `src/lib/brand-logo.ts`; the header crest and member PDF (`src/lib/member-pdf.ts`, built client-side with pdf-lib when the details dialog opens so the download click is instant) both read it.
- Admin edits go through the `updateSubmission` server function (admin check + RLS as the admin) and always UPDATE the same row; a DB trigger locks `member_id`/`created_at`, and replaced photos are uploaded first, then the old file is removed.
- Shared form rules live in `src/lib/validation.ts` (covered by `src/test/validation.test.ts`); optional fields (blood group, NID) are stored as NULL when blank, and the NID format is also enforced by a DB check constraint so no path can save a malformed NID.
- Shared-passcode directory reads and correction requests validate the HttpOnly unlock cookie server-side; knowing a member ID never authorizes a submission update.
- Corrections store snapshots separately, with one pending request per submission; the admin-only review RPC atomically verifies identity confirmation and snapshot freshness, then updates the existing row and review status. Replacement approvals retain the previous photo to avoid deleting existing data.
- Normalize server-generated signed storage URLs to the browser-configured origin before returning them, so private images remain reachable after deployment.
- Mount the logo splash in RootShell once per document opening, using the unchanged video asset and bounded static-logo fallback; in-app navigation must not replay it or alter the destination.
- Homepage navigation uses existing /members and /auth routes; Submissions, About and Contact scroll to homepage sections so the redesign does not bypass existing access checks.
<!-- AGENT-MEMORY:END -->
