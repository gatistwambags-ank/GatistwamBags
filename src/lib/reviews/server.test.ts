import { beforeEach, describe, expect, it, vi } from "vitest";
import { getReviewStatusBadge, mapRawCustomerReview } from "./types";

const rpcMock = vi.fn();
const getUserMock = vi.fn();

vi.mock("@/lib/server-env", () => ({
  readCatalogSource: () => "supabase",
}));

vi.mock("@/lib/auth/supabase-server", () => ({
  createSupabaseServerClient: async () => ({
    auth: { getUser: (...args: unknown[]) => getUserMock(...args) },
    rpc: (...args: unknown[]) => rpcMock(...args),
  }),
}));

describe("reviews server helpers and status mapping", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getUserMock.mockResolvedValue({ data: { user: { id: "u-1" } }, error: null });
  });

  it("maps known and unknown review statuses safely without throwing", () => {
    expect(getReviewStatusBadge("approved")).toEqual({ label: "Approved", variant: "eco" });
    expect(getReviewStatusBadge("hidden")).toEqual({ label: "Hidden", variant: "sale" });
    expect(getReviewStatusBadge("pending")).toEqual({
      label: "Pending approval",
      variant: "handmade",
    });
    expect(getReviewStatusBadge("unknown")).toEqual({
      label: "Pending approval",
      variant: "handmade",
    });
    expect(getReviewStatusBadge(undefined)).toEqual({
      label: "Pending approval",
      variant: "handmade",
    });

    const mapped = mapRawCustomerReview({
      id: "rev-1",
      product_id: "prod-1",
      status: null,
    });
    expect(mapped?.status).toBe("pending");
  });

  it("returns empty array instead of throwing when review RPC errors or rejects", async () => {
    const { getProductReviewViewerContext, listCustomerOwnReviewsFromServer } = await import(
      "./server"
    );

    rpcMock.mockResolvedValueOnce({ data: null, error: { message: "function does not exist" } });
    expect(await listCustomerOwnReviewsFromServer()).toEqual([]);

    rpcMock.mockRejectedValueOnce(new Error("Network down"));
    expect(await listCustomerOwnReviewsFromServer()).toEqual([]);

    rpcMock.mockRejectedValueOnce(new Error("Network down"));
    expect(await getProductReviewViewerContext("prod-1")).toBeNull();
  });
});
