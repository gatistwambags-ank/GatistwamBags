import { Download } from "lucide-react";
import { CustomerReviewDialog } from "@/components/reviews/customer-review-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ORDER_STATUS_LABEL,
  PAID_REFUND_NOTICE,
  type CustomerOrderSummary,
  type OrderStatus,
} from "@/lib/admin/orders";
import { formatINR } from "@/lib/money";
import { getReviewStatusBadge, type CustomerReviewRecord } from "@/lib/reviews/types";

export interface CustomerOrdersListProps {
  orders: CustomerOrderSummary[];
  reviewsByProduct?: Record<string, CustomerReviewRecord>;
  defaultAuthor?: string;
}

const statusBadgeVariant: Record<OrderStatus, "new" | "eco" | "handmade" | "sale"> = {
  pending: "handmade",
  confirmed: "new",
  shipped: "new",
  delivered: "eco",
  cancelled: "sale",
};

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function CustomerOrdersList({
  orders,
  reviewsByProduct = {},
  defaultAuthor = "",
}: CustomerOrdersListProps) {
  return (
    <section className="space-y-4 rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6">
      <h2 className="font-heading text-lg font-semibold text-primary">Your orders</h2>

      {orders.length === 0 ? (
        <p className="text-sm text-muted-foreground">You haven&apos;t placed any orders yet.</p>
      ) : (
        <ul aria-label="Your orders" className="space-y-3">
          {orders.map((order) => (
            <li
              key={order.id}
              className="space-y-2 rounded-md border border-border bg-background p-4 text-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono font-bold text-primary">{order.orderNumber}</span>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant={statusBadgeVariant[order.status]}>
                    {ORDER_STATUS_LABEL[order.status]}
                  </Badge>
                  <Badge variant={order.paymentStatus === "paid" ? "eco" : "handmade"}>
                    {order.paymentStatus === "paid" ? "Paid" : "Unpaid"}
                  </Badge>
                </div>
              </div>

              <p className="text-xs text-muted-foreground">
                Placed on {formatDate(order.createdAt)}
              </p>

              {order.items.length > 0 && (
                <ul className="space-y-2 border-t border-border pt-2 text-xs text-muted-foreground">
                  {order.items.map((item) => {
                    const existingReview = item.productId
                      ? (reviewsByProduct[item.productId] ?? null)
                      : null;
                    const canReviewItem = order.status === "delivered" && Boolean(item.productId);

                    return (
                      <li key={item.id} className="space-y-1.5">
                        <div className="flex justify-between gap-2">
                          <span className="min-w-0 break-words">
                            {item.productName} ({item.variantLabel}) × {item.quantity}
                          </span>
                          <span className="shrink-0 tabular-nums">
                            {formatINR(item.lineTotalPaise)}
                          </span>
                        </div>
                        {canReviewItem && item.productId && (
                          <div className="flex flex-wrap items-center gap-2">
                            {existingReview && (() => {
                              const badge = getReviewStatusBadge(existingReview.status);
                              return (
                                <Badge variant={badge.variant}>Review: {badge.label}</Badge>
                              );
                            })()}
                            <CustomerReviewDialog
                              productId={item.productId}
                              productName={item.productName}
                              defaultAuthor={defaultAuthor}
                              existingReview={existingReview}
                              triggerLabel={existingReview ? "Edit review" : "Write a review"}
                            />
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="flex items-center justify-between border-t border-border pt-2 text-sm font-semibold text-foreground">
                <span>Total</span>
                <span className="tabular-nums">{formatINR(order.totalPaise)}</span>
              </div>

              {order.status === "cancelled" &&
                (order.cancellationMessage?.trim() || order.paymentStatus === "paid") && (
                  <div className="space-y-1.5 rounded-md border border-border bg-secondary/40 p-3 text-xs">
                    {order.cancellationMessage?.trim() && (
                      <div>
                        <p className="font-semibold text-primary">Message from Gatistwam</p>
                        <p className="mt-0.5 whitespace-pre-wrap break-words text-foreground">
                          {order.cancellationMessage}
                        </p>
                      </div>
                    )}
                    {order.paymentStatus === "paid" && (
                      <p className="font-medium text-foreground">{PAID_REFUND_NOTICE}</p>
                    )}
                  </div>
                )}

              {order.invoice && !order.invoice.gstBlocked && (
                <div className="space-y-2 pt-1">
                  {order.invoice.cancelledAt && (
                    <div className="flex items-center gap-2">
                      <Badge variant="sale">Invoice cancelled</Badge>
                    </div>
                  )}
                  <Button asChild variant="outline" className="w-full">
                    <a href={`/api/invoices/${order.id}`} download>
                      <Download className="size-4" aria-hidden="true" />
                      <span>
                        {order.invoice.cancelledAt
                          ? `Download cancelled invoice (${order.invoice.invoiceNumber})`
                          : `Download invoice (${order.invoice.invoiceNumber})`}
                      </span>
                    </a>
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
