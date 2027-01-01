import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NEWSLETTER_SIGNUP_NEUTRAL_MESSAGE } from "@/lib/newsletter/types";
import { NewsletterForm } from "./newsletter-form";

vi.mock("@/lib/newsletter/actions", () => ({
  subscribeNewsletterAction: vi.fn(async () => ({
    ok: true,
    message: NEWSLETTER_SIGNUP_NEUTRAL_MESSAGE,
  })),
}));

describe("NewsletterForm", () => {
  it("shows an inline error for an invalid email", async () => {
    render(<NewsletterForm />);

    const input = screen.getByLabelText(/Email address/);
    fireEvent.change(input, { target: { value: "not-an-email" } });
    fireEvent.click(screen.getByRole("button", { name: "Subscribe" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Please enter a valid email address");
  });

  it("shows neutral confirmation message after submitting a valid email", async () => {
    render(<NewsletterForm />);

    const input = screen.getByLabelText(/Email address/);
    fireEvent.change(input, { target: { value: "reader@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Subscribe" }));

    expect(await screen.findByText(NEWSLETTER_SIGNUP_NEUTRAL_MESSAGE)).toBeInTheDocument();
  });
});
