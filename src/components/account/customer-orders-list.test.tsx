import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { expectBasicA11y } from "@/test/a11y";
import { CustomerOrdersList } from "./customer-orders-list";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock("@/lib/reviews/actions", () => ({
  submitCustomerReviewAction: vi.fn(async () => ({ ok: true })),
}));

describe("CustomerOrdersList", () => {
  it("shows cancellation message, paid refund notice, and cancelled invoice badge on /account", () => {
    const view = render(
      <CustomerOrdersList
        orders={[
          {
            id: "ord-1",
            orderNumber: "GTW-CANC1001",
            status: "cancelled",
            paymentStatus: "paid",
            subtotalPaise: 50000,
            shippingPaise: 9900,
            totalPaise: 59900,
            createdAt: "2026-12-25T10:00:00.000Z",
            cancellationMessage: "Fabric ran out of stock.",
            items: [],
            invoice: {
              id: "inv-1",
              invoiceNumber: "GTW-INV-00001",
              gstBlocked: false,
              emailedAt: "2026-12-25T11:00:00.000Z",
              cancelledAt: "2026-12-26T08:00:00.000Z",
            },
          },
        ]}
      />,
    );

    expect(screen.getByText("Message from Gatistwam")).toBeInTheDocument();
    expect(screen.getByText("Fabric ran out of stock.")).toBeInTheDocument();
    expect(screen.getByText(/contact you regarding the refund/i)).toBeInTheDocument();
    expect(screen.getByText("Invoice cancelled")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Download cancelled invoice \(GTW-INV-00001\)/i }),
    ).toHaveAttribute("href", "/api/invoices/ord-1");
    expectBasicA11y(view.container);
  });

  it("does not show refund wording for cancelled unpaid orders with no message", () => {
    render(
      <CustomerOrdersList
        orders={[
          {
            id: "ord-2",
            orderNumber: "GTW-CANC1002",
            status: "cancelled",
            paymentStatus: "unpaid",
            subtotalPaise: 50000,
            shippingPaise: 0,
            totalPaise: 50000,
            createdAt: "2026-12-25T10:00:00.000Z",
            cancellationMessage: null,
            items: [],
            invoice: null,
          },
        ]}
      />,
    );

    expect(screen.queryByText(/refund/i)).not.toBeInTheDocument();
    expect(screen.queryByText("Message from Gatistwam")).not.toBeInTheDocument();
  });

  it("shows Write a review / Edit review only on delivered items", () => {
    const view = render(
      <CustomerOrdersList
        defaultAuthor="Aditi R"
        reviewsByProduct={{
          "prod-reviewed": {
            id: "rev-1",
            productId: "prod-reviewed",
            author: "Aditi R",
            rating: 5,
            title: "Great",
            body: "Love it",
            status: "pending",
            createdAt: "2026-12-26T10:00:00.000Z",
            updatedAt: "2026-12-26T10:00:00.000Z",
          },
        }}
        orders={[
          {
            id: "ord-deliv",
            orderNumber: "GTW-DELIV001",
            status: "delivered",
            paymentStatus: "paid",
            subtotalPaise: 100000,
            shippingPaise: 0,
            totalPaise: 100000,
            createdAt: "2026-12-20T10:00:00.000Z",
            items: [
              {
                id: "i-1",
                productId: "prod-new",
                productName: "Tote A",
                productSlug: "tote-a",
                variantLabel: "Natural",
                sku: "TA-1",
                unitPricePaise: 50000,
                quantity: 1,
                lineTotalPaise: 50000,
              },
              {
                id: "i-2",
                productId: "prod-reviewed",
                productName: "Tote B",
                productSlug: "tote-b",
                variantLabel: "Navy",
                sku: "TB-1",
                unitPricePaise: 50000,
                quantity: 1,
                lineTotalPaise: 50000,
              },
            ],
          },
          {
            id: "ord-ship",
            orderNumber: "GTW-SHIP001",
            status: "shipped",
            paymentStatus: "paid",
            subtotalPaise: 50000,
            shippingPaise: 9900,
            totalPaise: 59900,
            createdAt: "2026-12-24T10:00:00.000Z",
            items: [
              {
                id: "i-3",
                productId: "prod-shipped",
                productName: "Tote C",
                productSlug: "tote-c",
                variantLabel: "Green",
                sku: "TC-1",
                unitPricePaise: 50000,
                quantity: 1,
                lineTotalPaise: 50000,
              },
            ],
          },
        ]}
      />,
    );

    expect(screen.getAllByRole("button", { name: "Write a review" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Edit review" })).toHaveLength(1);
    expect(screen.getByText("Review: Pending approval")).toBeInTheDocument();
    expectBasicA11y(view.container);
  });

  it("falls back safely instead of crashing on unknown or missing review status", () => {
    render(
      <CustomerOrdersList
        defaultAuthor="Aditi R"
        reviewsByProduct={{
          "prod-unknown": {
            id: "rev-x",
            productId: "prod-unknown",
            author: "Aditi R",
            rating: 4,
            title: "",
            body: "Nice bag",
            status: "unexpected_status" as unknown as "pending",
            createdAt: "2026-12-26T10:00:00.000Z",
            updatedAt: "2026-12-26T10:00:00.000Z",
          },
        }}
        orders={[
          {
            id: "ord-deliv",
            orderNumber: "GTW-DELIV002",
            status: "delivered",
            paymentStatus: "paid",
            subtotalPaise: 50000,
            shippingPaise: 9900,
            totalPaise: 59900,
            createdAt: "2026-12-20T10:00:00.000Z",
            items: [
              {
                id: "i-1",
                productId: "prod-unknown",
                productName: "Tote X",
                productSlug: "tote-x",
                variantLabel: "Natural",
                sku: "TX-1",
                unitPricePaise: 50000,
                quantity: 1,
                lineTotalPaise: 50000,
              },
            ],
          },
        ]}
      />,
    );

    expect(screen.getByText("Review: Pending approval")).toBeInTheDocument();
  });
});
