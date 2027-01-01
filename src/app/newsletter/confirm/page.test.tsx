import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NewsletterTokenForm } from "@/components/newsletter/newsletter-token-form";
import { expectBasicA11y } from "@/test/a11y";
import { metadata as unsubMeta } from "../unsubscribe/page";
import { metadata as confirmMeta } from "./page";

vi.mock("@/lib/newsletter/actions", () => ({
  confirmNewsletterAction: vi.fn(async () => ({ ok: true, message: "Subscribed!" })),
  unsubscribeNewsletterAction: vi.fn(async () => ({ ok: true, message: "Unsubscribed!" })),
}));

describe("newsletter confirm & unsubscribe pages", () => {
  it("marks both pages noindex and renders POST action buttons", () => {
    expect(confirmMeta.robots).toEqual({ index: false, follow: false });
    expect(unsubMeta.robots).toEqual({ index: false, follow: false });

    const confirm = render(<NewsletterTokenForm mode="confirm" token={"a".repeat(64)} />);
    expect(screen.getByRole("button", { name: "Confirm subscription" })).toBeInTheDocument();
    expectBasicA11y(confirm.container);
    confirm.unmount();

    const unsub = render(<NewsletterTokenForm mode="unsubscribe" token={"b".repeat(64)} />);
    expect(screen.getByRole("button", { name: "Unsubscribe" })).toBeInTheDocument();
    expectBasicA11y(unsub.container);
  });
});
