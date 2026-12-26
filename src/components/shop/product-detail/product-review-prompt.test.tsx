import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ProductReviewPrompt } from "./product-review-prompt";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock("@/lib/reviews/actions", () => ({
  submitCustomerReviewAction: vi.fn(async () => ({ ok: true })),
}));

describe("ProductReviewPrompt", () => {
  it("prompts guests to sign in and return to the product reviews section", () => {
    render(
      <ProductReviewPrompt
        productId="11111111-1111-4111-8111-111111111111"
        productName="Royal X bag"
        productSlug="royal-x-bag"
        isSignedIn={false}
        reviewState={{ canReview: false, review: null }}
      />,
    );

    expect(screen.getByRole("link", { name: "Write a review" })).toHaveAttribute(
      "href",
      "/account?next=%2Fproducts%2Froyal-x-bag%23reviews",
    );
  });

  it("blocks ineligible signed-in customers and allows delivered buyers to write or edit", () => {
    const ineligible = render(
      <ProductReviewPrompt
        productId="11111111-1111-4111-8111-111111111111"
        productName="Royal X bag"
        productSlug="royal-x-bag"
        isSignedIn={true}
        reviewState={{ canReview: false, review: null }}
      />,
    );
    expect(screen.getByText(/delivered order for this product/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Write a review" })).not.toBeInTheDocument();
    ineligible.unmount();

    const eligibleNew = render(
      <ProductReviewPrompt
        productId="11111111-1111-4111-8111-111111111111"
        productName="Royal X bag"
        productSlug="royal-x-bag"
        isSignedIn={true}
        defaultAuthor="Aditi R"
        reviewState={{ canReview: true, review: null }}
      />,
    );
    expect(screen.getByRole("button", { name: "Write a review" })).toBeInTheDocument();
    eligibleNew.unmount();

    render(
      <ProductReviewPrompt
        productId="11111111-1111-4111-8111-111111111111"
        productName="Royal X bag"
        productSlug="royal-x-bag"
        isSignedIn={true}
        reviewState={{
          canReview: true,
          review: {
            id: "rev-1",
            productId: "11111111-1111-4111-8111-111111111111",
            author: "Aditi R",
            rating: 5,
            title: "Great bag",
            body: "Holding up wonderfully.",
            status: "pending",
            createdAt: "2026-12-26T10:00:00.000Z",
            updatedAt: "2026-12-26T10:00:00.000Z",
          },
        }}
      />,
    );
    expect(screen.getByText("Pending approval")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit review" })).toBeInTheDocument();
  });
});
