import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AdminSessionRefresh } from "@/components/admin/admin-session-refresh";
import { NewsletterComposer } from "@/components/admin/newsletter-composer";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createSupabaseServerClient } from "@/lib/auth/supabase-server";
import type { NewsletterAdminOverview } from "@/lib/newsletter/types";

export const metadata: Metadata = {
  title: "Newsletter",
  robots: { index: false, follow: false },
};

export default async function AdminNewsletterPage() {
  const admin = await requireAdmin({ next: "/admin/newsletter" });
  const supabase = await createSupabaseServerClient();

  let overview: NewsletterAdminOverview = {
    confirmedCount: 0,
    pendingCount: 0,
    unsubscribedCount: 0,
    campaigns: [],
  };
  let loadError: string | null = null;

  const { data, error } = await supabase.rpc("admin_get_newsletter_overview");
  if (error) {
    loadError = error.message;
  } else if (data && typeof data === "object") {
    const raw = data as {
      confirmed_count?: number;
      pending_count?: number;
      unsubscribed_count?: number;
      campaigns?: Array<{
        id: string;
        subject: string;
        status: "sending" | "sent" | "partial" | "failed";
        recipient_count: number;
        sent_count: number;
        failed_count: number;
        error_summary: string | null;
        created_at: string;
        sent_at: string | null;
      }>;
    };
    overview = {
      confirmedCount: raw.confirmed_count ?? 0,
      pendingCount: raw.pending_count ?? 0,
      unsubscribedCount: raw.unsubscribed_count ?? 0,
      campaigns: (raw.campaigns ?? []).map((c) => ({
        id: c.id,
        subject: c.subject,
        status: c.status,
        recipientCount: c.recipient_count,
        sentCount: c.sent_count,
        failedCount: c.failed_count,
        errorSummary: c.error_summary,
        createdAt: c.created_at,
        sentAt: c.sent_at,
      })),
    };
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <AdminSessionRefresh />

      <div className="space-y-2 border-b border-border pb-5">
        <Link
          href="/admin"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-sm text-sm font-medium text-primary hover:text-brand hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>Back to admin</span>
        </Link>
        <h1 className="font-heading text-3xl font-bold text-primary">Newsletter</h1>
        <p className="text-sm text-muted-foreground">
          Compose and send updates to double-opt-in confirmed subscribers.
        </p>
      </div>

      {loadError && (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm font-medium text-destructive"
        >
          Could not load newsletter data: {loadError}
        </div>
      )}

      <NewsletterComposer overview={overview} adminEmail={admin.email} />
    </div>
  );
}
