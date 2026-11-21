import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";
import { Loader2, ShieldCheck, Trash2, UserPlus } from "lucide-react";

import { addAdmin, listAdmins, removeAdmin, type AdminAccount } from "@/lib/admin.functions";
import { adminCredentialsSchema } from "@/lib/validation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const adminsQuery = queryOptions({
  queryKey: ["admin", "admins"],
  queryFn: () => listAdmins(),
});

export const Route = createFileRoute("/_authenticated/admin/admins")({
  head: () => ({
    meta: [
      { title: "Administrators — Best29" },
      { name: "description", content: "Manage Best29 administrator accounts." },
      { property: "og:title", content: "Administrators — Best29" },
      { property: "og:description", content: "Manage Best29 administrator accounts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(adminsQuery),
  component: AdminsPage,
});

function AdminsPage() {
  const { data: admins } = useSuspenseQuery(adminsQuery);
  const queryClient = useQueryClient();
  const add = useServerFn(addAdmin);
  const remove = useServerFn(removeAdmin);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [toRemove, setToRemove] = useState<AdminAccount | null>(null);
  const [removing, setRemoving] = useState(false);

  async function onAdd(e: FormEvent) {
    e.preventDefault();
    const parsed = adminCredentialsSchema.safeParse({ email, password });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Check the details");
      return;
    }
    setBusy(true);
    try {
      const res = await add({ data: parsed.data });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`${parsed.data.email} is now an administrator`);
      setEmail("");
      setPassword("");
      await queryClient.invalidateQueries({ queryKey: ["admin", "admins"] });
    } catch {
      toast.error("Could not add administrator");
    } finally {
      setBusy(false);
    }
  }

  async function onRemove() {
    if (!toRemove) return;
    setRemoving(true);
    try {
      const res = await remove({ data: { userId: toRemove.userId } });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Administrator removed");
      setToRemove(null);
      await queryClient.invalidateQueries({ queryKey: ["admin", "admins"] });
    } catch {
      toast.error("Could not remove administrator");
    } finally {
      setRemoving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Administrators</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Everyone here can view, download and delete member submissions.
        </p>
      </div>

      <section className="overflow-hidden rounded-2xl border bg-card shadow-card">
        <ul className="divide-y">
          {admins.map((a) => (
            <li key={a.userId} className="flex items-center gap-3 px-4 py-3.5">
              <div className="grid size-10 shrink-0 place-items-center rounded-full bg-crimson-soft">
                <ShieldCheck className="size-5 text-accent-foreground" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate font-medium">{a.email}</span>
                  {a.isYou ? <Badge variant="crimson">You</Badge> : null}
                </div>
                <div className="text-xs text-muted-foreground">
                  Added {format(parseISO(a.addedAt), "d MMM yyyy")}
                </div>
              </div>
              {!a.isYou ? (
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-destructive hover:text-destructive"
                  onClick={() => setToRemove(a)}
                  aria-label={`Remove ${a.email}`}
                >
                  <Trash2 />
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border bg-card p-5 shadow-card">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <UserPlus className="size-5 text-crimson" /> Add an administrator
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Create their login and share the password with them privately.
        </p>
        <form onSubmit={onAdd} className="mt-4 space-y-4">
          <div>
            <Label htmlFor="new-email">Email</Label>
            <Input
              id="new-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-2 h-11 rounded-xl text-base"
              autoComplete="off"
              required
            />
          </div>
          <div>
            <Label htmlFor="new-password">Password (min. 8 characters)</Label>
            <Input
              id="new-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-2 h-11 rounded-xl text-base"
              autoComplete="new-password"
              required
            />
          </div>
          <Button type="submit" variant="brand" className="h-11 w-full" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <UserPlus />} Add administrator
          </Button>
        </form>
      </section>

      <AlertDialog open={!!toRemove} onOpenChange={(o) => !o && setToRemove(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this administrator?</AlertDialogTitle>
            <AlertDialogDescription>
              {toRemove?.email} will lose access and their login will be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removing}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void onRemove();
              }}
              disabled={removing}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {removing ? <Loader2 className="animate-spin" /> : null} Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
