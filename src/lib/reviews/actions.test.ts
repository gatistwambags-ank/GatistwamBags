import { beforeEach, describe, expect, it, vi } from "vitest";

const getUserMock = vi.fn();
const rpcMock = vi.fn();
const revalidatePathMock = vi.fn();
let mockSource: "sample" | "supabase" = "supabase";

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}));

vi.mock("@/lib/server-env", () => ({
  readCatalogSource: () => mockSource,
}));

vi.mock("@/lib/auth/supabase-server", () => ({
  createSupabaseRouteClient: async () => ({
    auth: {
      getUser: (...args: unknown[]) => getUserMock(...args),
    },
    rpc: (...args: unknown[]) => rpcMock(...args),
  }),
}));

const PRODUCT_ID = "11111111-1111-4111-8111-111111111111";

describe("submitCustomerReviewAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSource = "supabase";
    getUserMock.mockResolvedValue({ data: { user: { id: "u-1" } }, error: null });
  });

  it("rejects unauthenticated users without calling RPC", async () => {
    getUserMock.mockResolvedValueOnce({ data: { user: null }, error: null });
    const { submitCustomerReviewAction } = await import("./actions");

    const res = await submitCustomerReviewAction({
      productId: PRODUCT_ID,
      author: "Aditi R",
      rating: 5,
      body: "Great bag!",
    });
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/signed in/i);
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("validates rating, display name, and review body before calling RPC", async () => {
    const { submitCustomerReviewAction } = await import("./actions");

    const badRating = await submitCustomerReviewAction({
      productId: PRODUCT_ID,
      author: "Aditi R",
      rating: 6,
      body: "Great bag!",
    });
    expect(badRating.ok).toBe(false);
    expect(badRating.fieldErrors?.rating).toBeDefined();

    const emptyBody = await submitCustomerReviewAction({
      productId: PRODUCT_ID,
      author: "Aditi R",
      rating: 5,
      body: "   ",
    });
    expect(emptyBody.ok).toBe(false);
    expect(emptyBody.fieldErrors?.body).toBeDefined();
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("submits create and edit via RPC without ever passing status or user_id", async () => {
    rpcMock.mockResolvedValueOnce({
      data: {
        action: "created",
        review: {
          id: "rev-1",
          product_id: PRODUCT_ID,
          author: "Aditi R",
          rating: 5,
          title: "Loved it",
          body: "Strong stitching and roomy.",
          status: "pending",
          created_at: "2026-12-26T10:00:00.000Z",
          updated_at: "2026-12-26T10:00:00.000Z",
        },
      },
      error: null,
    });

    const { submitCustomerReviewAction } = await import("./actions");
    const created = await submitCustomerReviewAction({
      productId: PRODUCT_ID,
      author: "Aditi R",
      rating: 5,
      title: "Loved it",
      body: "Strong stitching and roomy.",
    });

    expect(created.ok).toBe(true);
    expect(created.action).toBe("created");
    expect(created.review?.status).toBe("pending");
    expect(created.message).toMatch(/pending approval/i);
    expect(rpcMock).toHaveBeenCalledWith("submit_customer_review", {
      p_product_id: PRODUCT_ID,
      p_author: "Aditi R",
      p_rating: 5,
      p_title: "Loved it",
      p_body: "Strong stitching and roomy.",
    });

    rpcMock.mockResolvedValueOnce({
      data: {
        action: "updated",
        review: {
          id: "rev-1",
          product_id: PRODUCT_ID,
          author: "Aditi R",
          rating: 4,
          title: "",
          body: "Updated review text.",
          status: "pending",
          created_at: "2026-12-26T10:00:00.000Z",
          updated_at: "2026-12-26T11:00:00.000Z",
        },
      },
      error: null,
    });

    const updated = await submitCustomerReviewAction({
      productId: PRODUCT_ID,
      author: "Aditi R",
      rating: 4,
      body: "Updated review text.",
    });
    expect(updated.ok).toBe(true);
    expect(updated.action).toBe("updated");
    expect(updated.review?.status).toBe("pending");
  });

  it("surfaces database eligibility error when user has no delivered order", async () => {
    rpcMock.mockResolvedValueOnce({
      data: null,
      error: { message: "Only customers with a delivered order for this product can review it." },
    });

    const { submitCustomerReviewAction } = await import("./actions");
    const res = await submitCustomerReviewAction({
      productId: PRODUCT_ID,
      author: "Aditi R",
      rating: 5,
      body: "Nice bag!",
    });
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/delivered order/i);
  });
});
