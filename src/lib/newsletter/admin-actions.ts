"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createSupabaseRouteClient } from "@/lib/auth/supabase-server";
import { getSiteSettings } from "@/lib/content/storefront-content";
import { sendNewsletterBatchEmails } from "@/lib/email/resend";
import { getSiteUrl } from "@/lib/seo/site-url";
import { renderNewsletterEmailHtml } from "./template";
import {
  newsletterComposeSchema,
  type NewsletterComposeInput,
} from "./types";

export interface NewsletterAdminActionResult {
  ok: boolean;
  message?: string;
  error?: string;
  sentCount?: number;
  failedCount?: number;
}

export async function sendTestNewsletterAction(
  input: NewsletterComposeInput,
): Promise<NewsletterAdminActionResult> {
  const admin = await requireAdmin({ next: "/admin/newsletter" });

  const parsed = newsletterComposeSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check your newsletter details." };
  }

  const siteUrl = getSiteUrl();
  const settings = await getSiteSettings();
  const unsubUrl = `${siteUrl}/newsletter/unsubscribe`;
  const apiUnsubUrl = `${siteUrl}/api/newsletter/unsubscribe`;
  const html = renderNewsletterEmailHtml({
    subject: `[TEST] ${parsed.data.subject}`,
    heading: parsed.data.heading,
    message: parsed.data.message,
    imageUrl: parsed.data.imageUrl,
    buttonText: parsed.data.buttonText,
    buttonUrl: parsed.data.buttonUrl,
    businessAddress: settings.address,
    unsubscribeUrl: unsubUrl,
    siteUrl,
  });

  const result = await sendNewsletterBatchEmails([
    {
      to: admin.email,
      subject: `[TEST] ${parsed.data.subject}`,
      html,
      unsubscribeApiUrl: apiUnsubUrl,
      idempotencyKey: `nl-test-${crypto.randomUUID()}`,
    },
  ]);

  if (result.skipped) {
    return {
      ok: false,
      error: "Test email skipped: Resend env vars (RESEND_API_KEY, ORDER_EMAIL_FROM, ORDER_ALERT_EMAIL) are not set.",
    };
  }

  if (result.sentCount === 0) {
    return {
      ok: false,
      error: result.errors[0] ?? "Failed to send test email.",
    };
  }

  return {
    ok: true,
    message: `Test email sent to ${admin.email}.`,
  };
}

export async function sendNewsletterCampaignAction(
  input: NewsletterComposeInput,
): Promise<NewsletterAdminActionResult> {
  const admin = await requireAdmin({ next: "/admin/newsletter" });

  const parsed = newsletterComposeSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check your newsletter details." };
  }

  const idempotencyKey = parsed.data.idempotencyKey?.trim();
  if (!idempotencyKey) {
    return { ok: false, error: "Missing send key. Reload the page and try again." };
  }

  const supabase = await createSupabaseRouteClient();

  // Strictly fetch ONLY confirmed subscribers (never pending or unsubscribed).
  const { data: rawRecipients, error: recError } = await supabase.rpc(
    "admin_get_confirmed_newsletter_recipients",
  );
  if (recError) {
    return { ok: false, error: `Could not load subscribers: ${recError.message}` };
  }

  const recipients = (rawRecipients ?? []) as Array<{
    id: string;
    email: string;
    unsubscribe_token: string;
  }>;

  if (recipients.length === 0) {
    return { ok: false, error: "There are no confirmed subscribers yet." };
  }

  // Reserve campaign row BEFORE sending to guarantee idempotency / block double sends.
  const { data: campaign, error: insertError } = await supabase
    .from("newsletter_campaigns")
    .insert({
      subject: parsed.data.subject,
      heading: parsed.data.heading,
      message: parsed.data.message,
      image_url: parsed.data.imageUrl || null,
      button_text: parsed.data.buttonText || null,
      button_url: parsed.data.buttonUrl || null,
      status: "sending",
      recipient_count: recipients.length,
      idempotency_key: idempotencyKey,
      created_by: admin.userId,
    })
    .select("id")
    .single();

  if (insertError || !campaign) {
    if (insertError?.code === "23505" || /duplicate key/i.test(insertError?.message ?? "")) {
      return { ok: false, error: "This newsletter has already been sent." };
    }
    return { ok: false, error: `Could not start newsletter send: ${insertError?.message ?? "unknown"}` };
  }

  const siteUrl = getSiteUrl();
  const settings = await getSiteSettings();
  const messages = recipients.map((rec) => {
    const unsubscribeUrl = `${siteUrl}/newsletter/unsubscribe?token=${encodeURIComponent(rec.unsubscribe_token)}`;
    const unsubscribeApiUrl = `${siteUrl}/api/newsletter/unsubscribe?token=${encodeURIComponent(rec.unsubscribe_token)}`;
    return {
      to: rec.email,
      subject: parsed.data.subject,
      html: renderNewsletterEmailHtml({
        subject: parsed.data.subject,
        heading: parsed.data.heading,
        message: parsed.data.message,
        imageUrl: parsed.data.imageUrl,
        buttonText: parsed.data.buttonText,
        buttonUrl: parsed.data.buttonUrl,
        businessAddress: settings.address,
        unsubscribeUrl,
        siteUrl,
      }),
      unsubscribeApiUrl,
      idempotencyKey: `nl-${campaign.id}-${rec.id}`,
    };
  });

  const batchResult = await sendNewsletterBatchEmails(messages);
  const status = batchResult.skipped
    ? "failed"
    : batchResult.failedCount === 0 && batchResult.sentCount > 0
      ? "sent"
      : batchResult.sentCount > 0
        ? "partial"
        : "failed";

  const errorSummary = batchResult.skipped
    ? "Resend env vars are not configured."
    : batchResult.errors.length > 0
      ? batchResult.errors.join(" | ").slice(0, 500)
      : null;

  await supabase
    .from("newsletter_campaigns")
    .update({
      status,
      sent_count: batchResult.sentCount,
      failed_count: batchResult.failedCount,
      error_summary: errorSummary,
      sent_at: batchResult.sentCount > 0 ? new Date().toISOString() : null,
    })
    .eq("id", campaign.id);

  revalidatePath("/admin/newsletter");

  if (status === "failed") {
    return {
      ok: false,
      error: errorSummary ?? "Newsletter send failed for all recipients.",
      sentCount: batchResult.sentCount,
      failedCount: batchResult.failedCount,
    };
  }

  if (status === "partial") {
    return {
      ok: true,
      message: `Sent to ${batchResult.sentCount} subscribers; ${batchResult.failedCount} failed. Check campaign history for details.`,
      sentCount: batchResult.sentCount,
      failedCount: batchResult.failedCount,
    };
  }

  return {
    ok: true,
    message: `Newsletter sent to ${batchResult.sentCount} confirmed subscriber${batchResult.sentCount === 1 ? "" : "s"}.`,
    sentCount: batchResult.sentCount,
    failedCount: 0,
  };
}
