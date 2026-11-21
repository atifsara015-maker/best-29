import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ArrowLeft, KeyRound, Loader2, ShieldAlert } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { Wordmark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createFirstAdmin, getSetupStatus } from "@/lib/portal.functions";
import { adminCredentialsSchema } from "@/lib/validation";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): { denied?: boolean } =>
    search["denied"] === true || search["denied"] === "true" ? { denied: true } : {},
  head: () => ({
    meta: [
      { title: "Admin Login — Best29 Member Portal" },
      { name: "description", content: "Secure sign-in for Best29 administrators." },
      { property: "og:title", content: "Admin Login — Best29" },
      { property: "og:description", content: "Secure sign-in for Best29 administrators." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { denied } = Route.useSearch();
  const navigate = useNavigate();
  const fetchSetup = useServerFn(getSetupStatus);
  const setupFirst = useServerFn(createFirstAdmin);
  const [mode, setMode] = useState<"login" | "setup">("login");
  const [needsSetup, setNeedsSetup] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchSetup()
      .then((r) => setNeedsSetup(r.needsSetup))
      .catch(() => setNeedsSetup(false));
    supabase.auth.getUser().then(({ data }) => {
      if (data.user && !denied) navigate({ to: "/admin", replace: true });
    });
  }, [fetchSetup, navigate, denied]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = adminCredentialsSchema.safeParse({ email, password });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Check your details");
      return;
    }
    setBusy(true);
    try {
      if (mode === "setup") {
        const res = await setupFirst({ data: parsed.data });
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        toast.success("Administrator account created");
      }
      const { error } = await supabase.auth.signInWithPassword(parsed.data);
      if (error) {
        toast.error("Incorrect email or password");
        return;
      }
      navigate({ to: "/admin", replace: true });
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-brand-gradient text-brand-foreground">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-10 pt-[max(1.25rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between">
          <Wordmark subtitle="Administration" />
          <Link
            to="/"
            className="flex items-center gap-1 text-sm text-brand-muted hover:text-brand-foreground"
          >
            <ArrowLeft className="size-4" /> Portal
          </Link>
        </div>

        <div className="my-auto pt-10">
          <div className="animate-rise rounded-2xl border border-crimson/25 bg-card p-6 text-card-foreground shadow-card">
            <div className="grid size-12 place-items-center rounded-xl bg-crimson-soft">
              <KeyRound className="size-6 text-accent-foreground" />
            </div>
            <h1 className="mt-4 text-2xl font-semibold">
              {mode === "setup" ? "Create first admin" : "Admin login"}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {mode === "setup"
                ? "Set up the first administrator account. More admins can be added later from the dashboard."
                : "Only authorised Best29 administrators can sign in."}
            </p>

            {denied ? (
              <div className="mt-4 flex gap-2 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
                <ShieldAlert className="size-4 shrink-0 translate-y-0.5" />
                This account does not have admin access.
              </div>
            ) : null}

            <form onSubmit={onSubmit} className="mt-6 space-y-4">
              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-2 h-12 rounded-xl text-base"
                  required
                />
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete={mode === "setup" ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-2 h-12 rounded-xl text-base"
                  required
                />
              </div>
              <Button type="submit" variant="brand" size="xl" className="w-full" disabled={busy}>
                {busy ? <Loader2 className="animate-spin" /> : null}
                {mode === "setup" ? "Create admin & sign in" : "Sign in"}
              </Button>
            </form>

            {needsSetup ? (
              <button
                type="button"
                onClick={() => setMode(mode === "setup" ? "login" : "setup")}
                className="mt-5 w-full text-center text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                {mode === "setup" ? "Back to sign in" : "First time? Create the first admin account"}
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
