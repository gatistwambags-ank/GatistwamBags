import { describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const rpcMock = vi.fn();

vi.mock("@/lib/server-env", () => ({
  readCatalogSource: () => "supabase",
}));

vi.mock("@/lib/auth/supabase-server", () => ({
  createSupabaseRouteClient: async () => ({
    rpc: (...args: unknown[]) => rpcMock(...args),
  }),
}));

describe("POST /api/newsletter/unsubscribe", () => {
  it("handles RFC 8058 one-click unsubscribe and rejects short tokens", async () => {
    const bad = await POST(
      new Request("https://gatistwam.in/api/newsletter/unsubscribe?token=short", { method: "POST" }),
    );
    expect(bad.status).toBe(400);

    rpcMock.mockResolvedValueOnce({ data: { ok: true }, error: null });
    const ok = await POST(
      new Request(`https://gatistwam.in/api/newsletter/unsubscribe?token=${"x".repeat(64)}`, {
        method: "POST",
      }),
    );
    expect(ok.status).toBe(200);
    expect(rpcMock).toHaveBeenCalledWith("unsubscribe_newsletter", { p_token: "x".repeat(64) });
  });
});
