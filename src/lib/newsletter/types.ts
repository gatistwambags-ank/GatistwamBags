import { z } from "zod";

export const NEWSLETTER_MAX_SUBJECT = 160;
export const NEWSLETTER_MAX_HEADING = 160;
export const NEWSLETTER_MAX_MESSAGE = 4000;
export const NEWSLETTER_MAX_BUTTON_TEXT = 40;

export const newsletterSignupSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").max(254),
  turnstileToken: z.string().trim().max(4096).optional(),
});

export function normalizeNewsletterUrl(
  raw: string | null | undefined,
  options?: { allowRelative?: boolean; siteUrl?: string },
): string | null {
  const trimmed = raw?.trim() ?? "";
  if (!trimmed) return null;

  if (options?.allowRelative && trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    if (trimmed.includes("\\") || trimmed.includes("://") || /[\r\n\t]/.test(trimmed)) {
      return null;
    }
    const base = (options.siteUrl ?? "https://gatistwam.in").replace(/\/+$/, "");
    return `${base}${trimmed}`;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export const newsletterComposeSchema = z
  .object({
    subject: z
      .string()
      .trim()
      .min(1, "Enter a subject line.")
      .max(NEWSLETTER_MAX_SUBJECT, `Subject must be ${NEWSLETTER_MAX_SUBJECT} characters or fewer.`),
    heading: z
      .string()
      .trim()
      .min(1, "Enter a heading.")
      .max(NEWSLETTER_MAX_HEADING, `Heading must be ${NEWSLETTER_MAX_HEADING} characters or fewer.`),
    message: z
      .string()
      .trim()
      .min(1, "Enter your newsletter message.")
      .max(NEWSLETTER_MAX_MESSAGE, `Message must be ${NEWSLETTER_MAX_MESSAGE} characters or fewer.`),
    imageUrl: z
      .string()
      .trim()
      .optional()
      .default("")
      .refine((v) => !v || normalizeNewsletterUrl(v) !== null, {
        message: "Image URL must be a valid https:// or http:// link.",
      }),
    buttonText: z
      .string()
      .trim()
      .max(
        NEWSLETTER_MAX_BUTTON_TEXT,
        `Button text must be ${NEWSLETTER_MAX_BUTTON_TEXT} characters or fewer.`,
      )
      .optional()
      .default(""),
    buttonUrl: z
      .string()
      .trim()
      .optional()
      .default("")
      .refine((v) => !v || normalizeNewsletterUrl(v, { allowRelative: true }) !== null, {
        message: "Button link must be an internal path (/...) or a valid https:// link.",
      }),
    idempotencyKey: z.string().trim().min(16).max(80).optional(),
  })
  .refine(
    (data) => {
      const hasText = Boolean(data.buttonText?.trim());
      const hasUrl = Boolean(data.buttonUrl?.trim());
      return hasText === hasUrl;
    },
    {
      message: "Provide both button text and button link, or leave both empty.",
      path: ["buttonUrl"],
    },
  );

export type NewsletterComposeInput = z.input<typeof newsletterComposeSchema>;

export interface NewsletterCampaignSummary {
  id: string;
  subject: string;
  status: "sending" | "sent" | "partial" | "failed";
  recipientCount: number;
  sentCount: number;
  failedCount: number;
  errorSummary: string | null;
  createdAt: string;
  sentAt: string | null;
}

export interface NewsletterAdminOverview {
  confirmedCount: number;
  pendingCount: number;
  unsubscribedCount: number;
  campaigns: NewsletterCampaignSummary[];
}

export const NEWSLETTER_SIGNUP_NEUTRAL_MESSAGE =
  "If this email can be subscribed, we've sent a confirmation link. Please check your inbox.";

export const RESEND_FREE_LIMITS = {
  emailsPerDay: 100,
  emailsPerMonth: 3000,
  batchSize: 100,
  broadcastContacts: 1000,
} as const;
