import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LayoutDashboard, LogOut, Users } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { Wordmark } from "@/components/brand";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: data.user.id,
      _role: "admin",
    });
    if (!isAdmin) {
      await supabase.auth.signOut();
      throw redirect({ to: "/auth", search: { denied: true } });
    }
    return { adminEmail: data.user.email ?? "" };
  },
  head: () => ({
    meta: [
      { title: "Admin Dashboard — Best29" },
      { name: "description", content: "Best29 member submissions dashboard." },
      { property: "og:title", content: "Admin Dashboard — Best29" },
      { property: "og:description", content: "Best29 member submissions dashboard." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminLayout,
});

function AdminLayout() {
  const { adminEmail } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const tab =
    "flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-brand-muted transition-colors hover:text-brand-foreground";
  const active = "bg-brand-foreground/10 text-brand-foreground";

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 bg-brand-gradient text-brand-foreground shadow-card">
        <div className="mx-auto max-w-5xl px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <div className="flex items-center justify-between gap-3">
            <Wordmark subtitle="Admin" />
            <div className="flex items-center gap-2">
              <span className="hidden text-xs text-brand-muted sm:inline">{adminEmail}</span>
              <Button variant="brand-ghost" size="icon" onClick={signOut} aria-label="Sign out">
                <LogOut />
              </Button>
            </div>
          </div>
          <nav className="mt-3 flex gap-1 pb-2">
            <Link to="/admin" activeOptions={{ exact: true }} className={tab} activeProps={{ className: active }}>
              <LayoutDashboard className="size-4" /> Dashboard
            </Link>
            <Link to="/admin/admins" className={tab} activeProps={{ className: active }}>
              <Users className="size-4" /> Admins
            </Link>
          </nav>
        </div>
        <div className="crimson-rule opacity-50" />
      </header>
      <main className="mx-auto max-w-5xl px-4 py-5">
        <Outlet />
      </main>
    </div>
  );
}
