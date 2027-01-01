import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NewsletterComposer } from "@/components/admin/newsletter-composer";
import { expectBasicA11y } from "@/test/a11y";
import { metadata } from "./page";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock("@/lib/newsletter/admin-actions", () => ({
  sendTestNewsletterAction: vi.fn(async () => ({ ok: true, message: "Test sent" })),
  sendNewsletterCampaignAction: vi.fn(async () => ({ ok: true, message: "Sent" })),
}));

describe("admin/newsletter page", () => {
  it("exports noindex metadata", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it("shows counts, free-tier warning over 100/day, live preview, and confirmation dialog", () => {
    const view = render(
      <NewsletterComposer
        adminEmail="owner@gatistwam.in"
        overview={{
          confirmedCount: 120,
          pendingCount: 5,
          unsubscribedCount: 2,
          campaigns: [
            {
              id: "c1",
              subject: "Launch update",
              status: "partial",
              recipientCount: 10,
              sentCount: 8,
              failedCount: 2,
              errorSummary: "Batch 2: Resend status 429",
              createdAt: "2027-01-01T10:00:00.000Z",
              sentAt: "2027-01-01T10:01:00.000Z",
            },
          ],
        }}
      />,
    );

    expect(screen.getByText("120")).toBeInTheDocument();
    expect(screen.getByText(/exceeds the daily free-tier cap/i)).toBeInTheDocument();
    expect(screen.getByText("Batch 2: Resend status 429")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Subject/), { target: { value: "New totes" } });
    fireEvent.change(screen.getByLabelText(/Heading/), { target: { value: "Back in stock" } });
    fireEvent.change(screen.getByLabelText(/Message/), { target: { value: "Fresh batch ready." } });
    expect(screen.getByText("Back in stock")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Send to 120 confirmed" }));
    expect(screen.getByText("Send newsletter now?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirm and send" })).toBeInTheDocument();
    expectBasicA11y(view.container);
  });
});
