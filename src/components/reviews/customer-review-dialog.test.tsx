import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { submitCustomerReviewAction } from "@/lib/reviews/actions";
import { expectBasicA11y } from "@/test/a11y";
import { CustomerReviewDialog } from "./customer-review-dialog";

const refreshMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));

vi.mock("@/lib/reviews/actions", () => ({
  submitCustomerReviewAction: vi.fn(async () => ({
    ok: true,
    action: "created",
    message: "Your review has been submitted and is pending approval.",
  })),
}));

const mockedSubmit = vi.mocked(submitCustomerReviewAction);

describe("CustomerReviewDialog", () => {
  it("submits a 1-5 star text-only review with accessible star keyboard navigation", async () => {
    const view = render(
      <CustomerReviewDialog
        productId="11111111-1111-4111-8111-111111111111"
        productName="Royal X bag"
        defaultAuthor="Aditi R"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Write a review" }));
    expect(screen.queryByLabelText(/photo|image|upload/i)).not.toBeInTheDocument();

    const fiveStar = screen.getByRole("radio", { name: "5 stars" });
    fireEvent.keyDown(fiveStar, { key: "ArrowLeft" });
    expect(screen.getByRole("radio", { name: "4 stars" })).toHaveAttribute("aria-checked", "true");

    fireEvent.change(screen.getByLabelText(/Your review/i), {
      target: { value: "Very sturdy handles and clean finish." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Submit review" }));

    await waitFor(() => {
      expect(mockedSubmit).toHaveBeenCalledWith({
        productId: "11111111-1111-4111-8111-111111111111",
        author: "Aditi R",
        rating: 4,
        title: "",
        body: "Very sturdy handles and clean finish.",
      });
    });
    expectBasicA11y(view.container);
  });

  it("shows current status badge and pending re-approval note when editing", () => {
    render(
      <CustomerReviewDialog
        productId="11111111-1111-4111-8111-111111111111"
        productName="Royal X bag"
        existingReview={{
          id: "rev-1",
          productId: "11111111-1111-4111-8111-111111111111",
          author: "Aditi R",
          rating: 5,
          title: "Loved it",
          body: "Great daily carry.",
          status: "approved",
          createdAt: "2026-12-25T10:00:00.000Z",
          updatedAt: "2026-12-25T10:00:00.000Z",
        }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Edit review" }));
    expect(screen.getByText("Approved")).toBeInTheDocument();
    expect(screen.getByText(/sends your review back to pending approval/i)).toBeInTheDocument();
  });
});
