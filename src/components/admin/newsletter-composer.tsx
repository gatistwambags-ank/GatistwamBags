"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Mail, Send } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  sendNewsletterCampaignAction,
  sendTestNewsletterAction,
} from "@/lib/newsletter/admin-actions";
import {
  NEWSLETTER_MAX_BUTTON_TEXT,
  NEWSLETTER_MAX_HEADING,
  NEWSLETTER_MAX_MESSAGE,
  NEWSLETTER_MAX_SUBJECT,
  normalizeNewsletterUrl,
  RESEND_FREE_LIMITS,
  type NewsletterAdminOverview,
} from "@/lib/newsletter/types";

export interface NewsletterComposerProps {
  overview: NewsletterAdminOverview;
  adminEmail: string;
}

const campaignBadgeVariant = {
  sending: "handmade",
  sent: "eco",
  partial: "handmade",
  failed: "sale",
} as const;

function makeIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `nl-camp-${crypto.randomUUID()}`;
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return `nl-camp-${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function NewsletterComposer({ overview, adminEmail }: NewsletterComposerProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [confirmOpen, setConfirmOpen] = React.useState(false);

  const [subject, setSubject] = React.useState("");
  const [heading, setHeading] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [imageUrl, setImageUrl] = React.useState("");
  const [buttonText, setButtonText] = React.useState("");
  const [buttonUrl, setButtonUrl] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [sendKey, setSendKey] = React.useState("");

  const previewImageUrl = normalizeNewsletterUrl(imageUrl);
  const previewButtonUrl = normalizeNewsletterUrl(buttonUrl, { allowRelative: true });
  const exceedsDailyFreeCap = overview.confirmedCount > RESEND_FREE_LIMITS.emailsPerDay;

  const openConfirmSend = () => {
    setError(null);
    if (!subject.trim() || !heading.trim() || !message.trim()) {
      setError("Enter a subject, heading, and message before sending.");
      return;
    }
    if (!sendKey) {
      setSendKey(makeIdempotencyKey());
    }
    setConfirmOpen(true);
  };

  const handleSendTest = () => {
    setError(null);
    startTransition(async () => {
      const result = await sendTestNewsletterAction({
        subject,
        heading,
        message,
        imageUrl,
        buttonText,
        buttonUrl,
      });
      if (!result.ok) {
        setError(result.error ?? "Could not send test email.");
        toast.error(result.error ?? "Could not send test email.");
        return;
      }
      toast.success(result.message ?? `Test sent to ${adminEmail}.`);
    });
  };

  const handleConfirmSend = () => {
    setError(null);
    const activeKey = sendKey || makeIdempotencyKey();
    startTransition(async () => {
      const result = await sendNewsletterCampaignAction({
        subject,
        heading,
        message,
        imageUrl,
        buttonText,
        buttonUrl,
        idempotencyKey: activeKey,
      });
      setConfirmOpen(false);
      if (!result.ok) {
        setError(result.error ?? "Newsletter send failed.");
        toast.error(result.error ?? "Newsletter send failed.");
        router.refresh();
        return;
      }
      toast.success(result.message ?? "Newsletter sent.");
      setSubject("");
      setHeading("");
      setMessage("");
      setImageUrl("");
      setButtonText("");
      setButtonUrl("");
      setSendKey("");
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      {/* Subscriber counts */}
      <section aria-label="Subscriber counts" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">Confirmed (will receive)</p>
          <p className="mt-1 font-heading text-2xl font-bold text-primary tabular-nums">
            {overview.confirmedCount}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">Pending confirmation</p>
          <p className="mt-1 font-heading text-2xl font-bold text-foreground tabular-nums">
            {overview.pendingCount}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">Unsubscribed</p>
          <p className="mt-1 font-heading text-2xl font-bold text-muted-foreground tabular-nums">
            {overview.unsubscribedCount}
          </p>
        </div>
      </section>

      <p
        role={exceedsDailyFreeCap ? "alert" : undefined}
        className="rounded-md border border-border bg-secondary/60 px-4 py-3 text-xs text-muted-foreground"
      >
        Resend free plan transactional API limit: up to{" "}
        <strong className="text-foreground">{RESEND_FREE_LIMITS.emailsPerDay} emails/day</strong>{" "}
        and{" "}
        <strong className="text-foreground">
          {RESEND_FREE_LIMITS.emailsPerMonth.toLocaleString("en-IN")} emails/month
        </strong>{" "}
        (shared with order, confirmation, invoice, and cancellation emails). Only confirmed
        subscribers are emailed; pending and unsubscribed contacts are never included.
        {exceedsDailyFreeCap && (
          <span className="mt-1 block font-semibold text-destructive">
            Warning: your confirmed subscriber count ({overview.confirmedCount}) exceeds the daily
            free-tier cap.
          </span>
        )}
      </p>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm font-medium text-destructive"
        >
          {error}
        </div>
      )}

      {/* Compose + live preview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="space-y-4 rounded-lg border border-border bg-card p-4 sm:p-6">
          <h2 className="font-heading text-lg font-semibold text-primary">Compose newsletter</h2>

          <FormField label="Subject" htmlFor="nl-subject" required>
            {(props) => (
              <Input
                {...props}
                maxLength={NEWSLETTER_MAX_SUBJECT}
                value={subject}
                onChange={(e) => {
                  setSubject(e.target.value);
                  setSendKey("");
                }}
                placeholder="New handstitched jute totes are here"
              />
            )}
          </FormField>

          <FormField label="Heading" htmlFor="nl-heading" required>
            {(props) => (
              <Input
                {...props}
                maxLength={NEWSLETTER_MAX_HEADING}
                value={heading}
                onChange={(e) => {
                  setHeading(e.target.value);
                  setSendKey("");
                }}
                placeholder="Fresh from our workshop"
              />
            )}
          </FormField>

          <div className="space-y-1.5">
            <FormField label="Message" htmlFor="nl-message" required>
              {(props) => (
                <Textarea
                  {...props}
                  maxLength={NEWSLETTER_MAX_MESSAGE}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    setSendKey("");
                  }}
                  placeholder="Write your update for subscribers..."
                  className="min-h-32 text-sm"
                />
              )}
            </FormField>
            <p className="text-right text-xs text-muted-foreground tabular-nums">
              {message.length} / {NEWSLETTER_MAX_MESSAGE}
            </p>
          </div>

          <FormField
            label="Image URL (optional)"
            htmlFor="nl-image"
            hint="Use a public https:// Cloudinary image URL."
          >
            {(props) => (
              <Input
                {...props}
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://res.cloudinary.com/..."
              />
            )}
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Button text (optional)" htmlFor="nl-btn-text">
              {(props) => (
                <Input
                  {...props}
                  maxLength={NEWSLETTER_MAX_BUTTON_TEXT}
                  value={buttonText}
                  onChange={(e) => setButtonText(e.target.value)}
                  placeholder="Shop new arrivals"
                />
              )}
            </FormField>

            <FormField label="Button link (optional)" htmlFor="nl-btn-url" hint="e.g. /new">
              {(props) => (
                <Input
                  {...props}
                  value={buttonUrl}
                  onChange={(e) => setButtonUrl(e.target.value)}
                  placeholder="/new"
                />
              )}
            </FormField>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isPending || !subject.trim() || !heading.trim() || !message.trim()}
              onClick={handleSendTest}
            >
              <Mail className="size-4" aria-hidden="true" />
              <span>Send test to {adminEmail}</span>
            </Button>

            <Button
              type="button"
              disabled={isPending || overview.confirmedCount === 0}
              onClick={openConfirmSend}
            >
              <Send className="size-4" aria-hidden="true" />
              <span>Send to {overview.confirmedCount} confirmed</span>
            </Button>
          </div>
        </section>

        {/* Safe JSX preview (no dangerouslySetInnerHTML) */}
        <section className="space-y-4 rounded-lg border border-border bg-card p-4 sm:p-6">
          <h2 className="font-heading text-lg font-semibold text-primary">Preview</h2>
          <div className="space-y-3 rounded-md border border-border bg-background p-4 text-sm">
            <p className="border-b border-border pb-2 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">Subject:</span>{" "}
              {subject.trim() || "Your subject line"}
            </p>
            <p className="font-heading text-base font-bold text-primary">Gatistwam</p>
            <h3 className="font-heading text-xl font-semibold text-primary">
              {heading.trim() || "Your heading"}
            </h3>
            {previewImageUrl && (
              <Image
                src={previewImageUrl}
                alt={heading.trim() || "Newsletter preview"}
                width={560}
                height={320}
                unoptimized
                className="h-auto w-full rounded-md border border-border object-cover"
              />
            )}
            <p className="whitespace-pre-wrap break-words leading-relaxed text-foreground">
              {message.trim() || "Your newsletter message will appear here."}
            </p>
            {buttonText.trim() && previewButtonUrl && (
              <div className="pt-2">
                <span className="inline-block rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground">
                  {buttonText.trim()}
                </span>
              </div>
            )}
            <p className="border-t border-border pt-3 text-xs text-muted-foreground">
              You are receiving this email because you confirmed your subscription.{" "}
              <span className="underline">Unsubscribe</span>
            </p>
          </div>
        </section>
      </div>

      {/* Campaign history */}
      <section className="space-y-3 rounded-lg border border-border bg-card p-4 sm:p-6">
        <h2 className="font-heading text-lg font-semibold text-primary">Recent sends</h2>
        {overview.campaigns.length === 0 ? (
          <p className="text-sm text-muted-foreground">No newsletters sent yet.</p>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {overview.campaigns.map((camp) => (
              <li
                key={camp.id}
                className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-foreground">{camp.subject}</span>
                    <Badge variant={campaignBadgeVariant[camp.status] ?? "handmade"}>
                      {camp.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Sent {camp.sentCount} / {camp.recipientCount}
                    {camp.failedCount > 0 ? ` · ${camp.failedCount} failed` : ""}
                  </p>
                  {camp.errorSummary && (
                    <p className="break-words text-xs font-medium text-destructive">
                      {camp.errorSummary}
                    </p>
                  )}
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {formatDateTime(camp.sentAt ?? camp.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Dialog open={confirmOpen} onOpenChange={(open) => !open && setConfirmOpen(false)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="pr-10">
            <DialogTitle>Send newsletter now?</DialogTitle>
            <DialogDescription>
              This will email <strong>{overview.confirmedCount}</strong> confirmed subscriber
              {overview.confirmedCount === 1 ? "" : "s"} with the subject{" "}
              <strong>&ldquo;{subject.trim()}&rdquo;</strong>. Pending and unsubscribed addresses
              are excluded.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmOpen(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="button" loading={isPending} onClick={handleConfirmSend}>
              Confirm and send
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
