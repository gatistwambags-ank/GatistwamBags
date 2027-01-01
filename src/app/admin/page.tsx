import type { Metadata } from "next";
import Link from "next/link";
import { AdminSessionRefresh } from "@/components/admin/admin-session-refresh";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/lib/auth/actions";
import { requireAdmin } from "@/lib/auth/require-admin";

export const metadata: Metadata = {
  title: "Admin dashboard",
  robots: { index: false, follow: false },
};

export default async function AdminDashboardPage() {
  const admin = await requireAdmin();

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-4xl flex-col gap-8 px-4 py-10 sm:px-6 lg:px-8">
      <AdminSessionRefresh />

      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-semibold tracking-wider text-brand uppercase">Gatistwam</p>
          <h1 className="font-heading text-3xl font-bold text-primary">Admin dashboard</h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span className="break-all">Signed in as {admin.email}</span>
            <Badge variant="new">{admin.role}</Badge>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button asChild variant="outline">
            <Link href="/">View storefront</Link>
          </Button>
          <form action={signOutAction}>
            <Button type="submit" variant="ghost">
              Sign out
            </Button>
          </form>
        </div>
      </header>

      <section className="rounded-lg border border-border bg-card p-5 sm:p-6">
        <h2 className="font-heading text-lg font-semibold text-primary">Manage store</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Manage your catalogue, homepage banners, announcements, contact details, and customer
          reviews.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/admin/orders">Manage orders</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/admin/products">Manage products</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/admin/categories">Manage categories</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/admin/content/hero">Hero slides</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/admin/content/announcements">Announcements</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/admin/content/settings">Site settings</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/admin/reviews">Reviews</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/admin/newsletter">Newsletter</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/admin/security">Security (2FA)</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
