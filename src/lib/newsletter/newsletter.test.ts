import { beforeEach, describe, expect, it, vi } from "vitest";
import { sendNewsletterBatchEmails } from "@/lib/email/resend";
import { renderNewsletterEmailHtml } from "./template";
import {
  NEWSLETTER_SIGNUP_NEUTRAL_MESSAGE,
  newsletterComposeSchema,
  normalizeNewsletterUrl,
} from "./types";

const rpcMock = vi.fn();
const insertMock = vi.fn();
const updateEqMock = vi.fn();
const verifyTurnstileMock = vi.fn();
const sendConfirmMock = vi.fn();
const sendBatchMock = vi.fn();
let mockTurnstileSecret: string | null = null;

vi.mock("next/headers", () => ({
  headers: async () => ({ get: () => "203.0.113.10" }),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/server-env", () => ({
  readCatalogSource: () => "supabase",
  getTurnstileSecretKey: () => mockTurnstileSecret,
  getResendEnv: () => ({
    RESEND_API_KEY: "re_test",
    ORDER_EMAIL_FROM: "Gatistwam <news@gatistwam.in>",
    ORDER_ALERT_EMAIL: "owner@gatistwam.in",
  }),
}));

vi.mock("@/lib/seo/site-url", () => ({
  getSiteUrl: () => "https://gatistwam.in",
}));

vi.mock("@/lib/content/storefront-content", () => ({
  getSiteSettings: async () => ({ address: "12 Craft Street, Ahmedabad" }),
}));

vi.mock("@/lib/auth/require-admin", () => ({
  requireAdmin: async () => ({ userId: "admin-1", email: "admin@gatistwam.in", role: "owner" }),
}));

vi.mock("@/lib/checkout/turnstile", () => ({
  verifyTurnstileToken: (...args: unknown[]) => verifyTurnstileMock(...args),
}));

vi.mock("@/lib/email/resend", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/email/resend")>();
  return {
    ...actual,
    sendNewsletterConfirmationEmail: (...args: unknown[]) => sendConfirmMock(...args),
    sendNewsletterBatchEmails: (...args: unknown[]) =>
      sendBatchMock.mock.calls.length >= 0 && typeof args[1] === "undefined" && mockUseBatchSpy
        ? sendBatchMock(...args)
        : actual.sendNewsletterBatchEmails(args[0] as never, args[1] as never),
  };
});

let mockUseBatchSpy = false;

vi.mock("@/lib/auth/supabase-server", () => ({
  createSupabaseRouteClient: async () => ({
    rpc: (...args: unknown[]) => rpcMock(...args),
    from: () => ({
      insert: (...args: unknown[]) => ({
        select: () => ({
          single: () => insertMock(...args),
        }),
      }),
      update: (payload: unknown) => ({
        eq: (col: string, val: string) => updateEqMock(payload, col, val),
      }),
    }),
  }),
}));

describe("newsletter template, validation, batch sending & actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockTurnstileSecret = null;
    mockUseBatchSpy = false;
  });

  it("escapes all template inputs, strips unsafe URL schemes, and hides optional blocks when empty", () => {
    const html = renderNewsletterEmailHtml({
      subject: '<script>alert("s")</script>',
      heading: "Hello <b>World</b>",
      message: "Line 1 <img src=x onerror=alert(1)>\nLine 2",
      imageUrl: "javascript:alert(1)",
      buttonText: 'Shop "Now"',
      buttonUrl: "/new",
      businessAddress: "12 & 14 Craft Lane, <Ahmedabad>",
      unsubscribeUrl: "https://gatistwam.in/newsletter/unsubscribe?token=abc",
      siteUrl: "https://gatistwam.in",
    });

    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<b>World</b>");
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("https://gatistwambags.com/brand/logo.png");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("Line 1 &lt;img src=x onerror=alert(1)&gt;<br/>Line 2");
    expect(html).toContain("https://gatistwam.in/new");
    expect(html).toContain("Shop &quot;Now&quot;");
    expect(html).toContain("12 &amp; 14 Craft Lane, &lt;Ahmedabad&gt;");
    expect(html).toContain("You received this because you subscribed at gatistwambags.com.");
    expect(html).toContain("Unsubscribe");

    const minimal = renderNewsletterEmailHtml({
      subject: "Hi",
      heading: "Simple",
      message: "No image, button, or address.",
      businessAddress: "TODO(client): address",
      unsubscribeUrl: "https://gatistwam.in/newsletter/unsubscribe?token=abc",
      siteUrl: "https://gatistwam.in",
    });
    expect(minimal).not.toContain('width="600"');
    expect(minimal).not.toContain("padding:14px 28px");
    expect(minimal).not.toContain("TODO(client)");
    expect(minimal).toContain("Handmade eco-friendly bags<br>");

    const withImage = renderNewsletterEmailHtml({
      subject: "Hi",
      heading: "Banner",
      message: "See below.",
      imageUrl: "https://res.cloudinary.com/ept7egv6/image/upload/v1/banner.jpg",
      imageAlt: 'New "Jute" tote',
      unsubscribeUrl: "https://gatistwam.in/newsletter/unsubscribe?token=abc",
      siteUrl: "https://gatistwam.in",
    });
    expect(withImage).toContain(
      '<img src="https://res.cloudinary.com/ept7egv6/image/upload/v1/banner.jpg" alt="New &quot;Jute&quot; tote" width="600"',
    );

    expect(normalizeNewsletterUrl("//evil.com", { allowRelative: true })).toBeNull();
    expect(
      newsletterComposeSchema.safeParse({
        subject: "S",
        heading: "H",
        message: "M",
        buttonText: "Click",
        buttonUrl: "",
      }).success,
    ).toBe(false);
  });

  it("chunks Resend batch emails by 100, adds List-Unsubscribe headers, and tracks partial failures", async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const fetchSpy = vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return calls.length === 1
        ? new Response("[]", { status: 200 })
        : new Response("err", { status: 429 });
    });

    const messages = Array.from({ length: 105 }, (_, i) => ({
      to: `u${i}@example.com`,
      subject: "Hello",
      html: "<p>Hi</p>",
      unsubscribeApiUrl: `https://gatistwam.in/api/newsletter/unsubscribe?token=${i}`,
      idempotencyKey: `key-${i}`,
    }));

    const res = await sendNewsletterBatchEmails(messages, {
      env: {
        RESEND_API_KEY: "re_test",
        ORDER_EMAIL_FROM: "Gatistwam <news@gatistwam.in>",
        ORDER_ALERT_EMAIL: "owner@gatistwam.in",
      },
      fetchImpl: fetchSpy as unknown as typeof fetch,
    });

    expect(calls).toHaveLength(2);
    expect(calls[0].url).toBe("https://api.resend.com/emails/batch");
    const firstBatch = JSON.parse(calls[0].init.body as string) as Array<{
      headers: Record<string, string>;
    }>;
    expect(firstBatch).toHaveLength(100);
    expect(firstBatch[0].headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(res.sentCount).toBe(100);
    expect(res.failedCount).toBe(5);
    expect(res.errors[0]).toContain("429");
  });

  it("shows identical neutral message whether subscriber already exists or is new, and enforces Turnstile", async () => {
    mockTurnstileSecret = "cf-secret";
    verifyTurnstileMock.mockResolvedValueOnce({ ok: false, error: "Check failed" });
    const { subscribeNewsletterAction } = await import("./actions");

    const blocked = await subscribeNewsletterAction({ email: "a@example.com" });
    expect(blocked.ok).toBe(false);
    expect(rpcMock).not.toHaveBeenCalled();

    verifyTurnstileMock.mockResolvedValueOnce({ ok: true });
    rpcMock.mockResolvedValueOnce({ data: { ok: true, should_send: false }, error: null });
    const existing = await subscribeNewsletterAction({
      email: "existing@example.com",
      turnstileToken: "tok",
    });
    expect(existing).toEqual({ ok: true, message: NEWSLETTER_SIGNUP_NEUTRAL_MESSAGE });
    expect(sendConfirmMock).not.toHaveBeenCalled();

    verifyTurnstileMock.mockResolvedValueOnce({ ok: true });
    rpcMock.mockResolvedValueOnce({
      data: {
        ok: true,
        should_send: true,
        confirm_token: "c".repeat(64),
        unsubscribe_token: "u".repeat(64),
      },
      error: null,
    });
    sendConfirmMock.mockResolvedValueOnce({ ok: true });
    const created = await subscribeNewsletterAction({
      email: "new@example.com",
      turnstileToken: "tok",
    });
    expect(created).toEqual({ ok: true, message: NEWSLETTER_SIGNUP_NEUTRAL_MESSAGE });
    expect(sendConfirmMock).toHaveBeenCalledTimes(1);
  });

  it("prevents double sends on duplicate idempotency_key and only sends to confirmed recipients", async () => {
    mockUseBatchSpy = true;
    rpcMock.mockResolvedValueOnce({
      data: [{ id: "s1", email: "ok@example.com", unsubscribe_token: "u".repeat(64) }],
      error: null,
    });
    insertMock.mockResolvedValueOnce({
      data: null,
      error: { code: "23505", message: "duplicate key value violates unique constraint" },
    });

    const { sendNewsletterCampaignAction } = await import("./admin-actions");
    const dup = await sendNewsletterCampaignAction({
      subject: "Sale",
      heading: "Weekend sale",
      message: "Hello!",
      idempotencyKey: "nl-camp-11111111-1111-4111-8111-111111111111",
    });
    expect(dup.ok).toBe(false);
    expect(dup.error).toMatch(/already been sent/i);
    expect(sendBatchMock).not.toHaveBeenCalled();

    rpcMock.mockResolvedValueOnce({
      data: [{ id: "s1", email: "ok@example.com", unsubscribe_token: "u".repeat(64) }],
      error: null,
    });
    insertMock.mockResolvedValueOnce({ data: { id: "camp-1" }, error: null });
    sendBatchMock.mockResolvedValueOnce({ sentCount: 1, failedCount: 0, errors: [] });
    updateEqMock.mockResolvedValueOnce({ error: null });

    const sent = await sendNewsletterCampaignAction({
      subject: "Sale",
      heading: "Weekend sale",
      message: "Hello!",
      idempotencyKey: "nl-camp-22222222-2222-4222-8222-222222222222",
    });
    expect(sent.ok).toBe(true);
    expect(sent.sentCount).toBe(1);
    expect(sendBatchMock).toHaveBeenCalledTimes(1);
  });
});
