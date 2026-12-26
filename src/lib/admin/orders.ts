import { z } from "zod";
import { formatINR } from "@/lib/money";

export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "shipped",
  "delivered",
  "cancelled",
] as const;

export const orderStatusSchema = z.enum(ORDER_STATUSES);
export type OrderStatus = z.infer<typeof orderStatusSchema>;

export const PAYMENT_STATUSES = ["unpaid", "paid"] as const;
export const paymentStatusSchema = z.enum(PAYMENT_STATUSES);
export type PaymentStatus = z.infer<typeof paymentStatusSchema>;

export const MAX_CANCELLATION_MESSAGE_LENGTH = 500;
export const cancellationMessageSchema = z
  .string()
  .trim()
  .max(
    MAX_CANCELLATION_MESSAGE_LENGTH,
    `Message to customer must be ${MAX_CANCELLATION_MESSAGE_LENGTH} characters or fewer.`,
  );

export const PAID_REFUND_NOTICE =
  "Because this order was marked as paid, our team will contact you regarding the refund.";

export type CancellationEmailStatus = "pending" | "sent" | "failed";

export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export function getAllowedNextStatuses(current: OrderStatus): readonly OrderStatus[] {
  return ALLOWED_ORDER_TRANSITIONS[current] ?? [];
}

export function isValidOrderTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_ORDER_TRANSITIONS[from]?.includes(to) ?? false;
}

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export interface AdminOrderSummary {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  city: string;
  state: string;
  subtotalPaise: number;
  shippingPaise: number;
  totalPaise: number;
  createdAt: string;
}

export interface OrderItemSnapshot {
  id: string;
  productId?: string | null;
  productName: string;
  productSlug: string;
  variantLabel: string;
  sku: string | null;
  unitPricePaise: number;
  quantity: number;
  lineTotalPaise: number;
}

export interface OrderStatusHistoryEntry {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  note: string | null;
  createdAt: string;
}

export interface OrderInvoiceSummary {
  id: string;
  invoiceNumber: string;
  gstBlocked: boolean;
  emailedAt: string | null;
  cancelledAt?: string | null;
}

export interface AdminOrderDetail extends AdminOrderSummary {
  addressLine1: string;
  addressLine2: string | null;
  pinCode: string;
  stockDeducted: boolean;
  stockRestored: boolean;
  cancellationMessage?: string | null;
  cancellationEmailStatus?: CancellationEmailStatus | null;
  cancellationEmailSentAt?: string | null;
  cancellationEmailError?: string | null;
  cancellationEmailAttempts?: number;
  items: OrderItemSnapshot[];
  history: OrderStatusHistoryEntry[];
  invoice?: OrderInvoiceSummary | null;
}

export interface CustomerOrderSummary {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  subtotalPaise: number;
  shippingPaise: number;
  totalPaise: number;
  createdAt: string;
  cancellationMessage?: string | null;
  items: OrderItemSnapshot[];
  invoice?: OrderInvoiceSummary | null;
}

export function buildOrderWhatsAppHref(order: Pick<
  AdminOrderSummary,
  "orderNumber" | "contactName" | "contactPhone" | "totalPaise"
>): string {
  const digits = order.contactPhone.replace(/\D/g, "");
  const fullNumber = digits.length === 10 ? `91${digits}` : digits;
  const text = `Hi ${order.contactName}, this is Gatistwam regarding your order ${order.orderNumber} (Total: ${formatINR(order.totalPaise)}). We'd like to confirm your order and arrange payment.`;
  return `https://wa.me/${fullNumber}?text=${encodeURIComponent(text)}`;
}

export interface OrdersDbClient {
  from(table: string): {
    select(columns: string): {
      order(
        column: string,
        opts?: { ascending?: boolean },
      ): PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>;
      eq(
        column: string,
        value: string,
      ): {
        order(
          column2: string,
          opts2?: { ascending?: boolean },
        ): PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>;
        maybeSingle(): PromiseLike<{ data: unknown | null; error: { message: string } | null }>;
      };
      in(
        column: string,
        values: string[],
      ): PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>;
    };
  };
  rpc(
    fn: string,
    args: Record<string, unknown>,
  ): PromiseLike<{ data: unknown; error: { message: string } | null }>;
}

interface RawOrderRow {
  id: string;
  order_number: string;
  status: string;
  payment_status?: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  address_line1: string;
  address_line2: string | null;
  city: string;
  state: string;
  pin_code: string;
  subtotal_paise: number;
  shipping_paise: number;
  total_paise: number;
  stock_deducted?: boolean;
  stock_restored?: boolean;
  cancellation_message?: string | null;
  cancellation_email_status?: string | null;
  cancellation_email_sent_at?: string | null;
  cancellation_email_error?: string | null;
  cancellation_email_attempts?: number | null;
  created_at: string;
}

interface RawOrderItemRow {
  id: string;
  order_id: string;
  product_id?: string | null;
  product_name: string;
  product_slug: string;
  variant_label: string;
  sku: string | null;
  unit_price_paise: number;
  quantity: number;
  line_total_paise: number;
}

function normalizeStatus(raw: string): OrderStatus {
  if (raw === "pending_payment") return "pending";
  return orderStatusSchema.safeParse(raw).success ? (raw as OrderStatus) : "pending";
}

function normalizePaymentStatus(raw: string | undefined): PaymentStatus {
  return raw === "paid" ? "paid" : "unpaid";
}

function normalizeCancellationEmailStatus(
  raw: string | null | undefined,
): CancellationEmailStatus | null {
  if (raw === "pending" || raw === "sent" || raw === "failed") return raw;
  return null;
}

export async function listAdminOrders(
  client: OrdersDbClient,
  filters: { q?: string; status?: string } = {},
): Promise<AdminOrderSummary[]> {
  const { data, error } = await client
    .from("orders")
    .select(
      "id, order_number, status, payment_status, contact_name, contact_email, contact_phone, city, state, subtotal_paise, shipping_paise, total_paise, created_at",
    )
    .order("created_at", { ascending: false });

  if (error) throw new Error(`Could not load orders: ${error.message}`);

  const query = (filters.q ?? "").trim().toLowerCase();
  const statusFilter = filters.status && filters.status !== "all" ? filters.status : null;

  return ((data ?? []) as RawOrderRow[])
    .map((row) => ({
      id: row.id,
      orderNumber: row.order_number,
      status: normalizeStatus(row.status),
      paymentStatus: normalizePaymentStatus(row.payment_status),
      contactName: row.contact_name,
      contactEmail: row.contact_email,
      contactPhone: row.contact_phone,
      city: row.city,
      state: row.state,
      subtotalPaise: row.subtotal_paise,
      shippingPaise: row.shipping_paise,
      totalPaise: row.total_paise,
      createdAt: row.created_at,
    }))
    .filter((order) => {
      if (statusFilter && order.status !== statusFilter) return false;
      if (!query) return true;
      return (
        order.orderNumber.toLowerCase().includes(query) ||
        order.contactName.toLowerCase().includes(query) ||
        order.contactEmail.toLowerCase().includes(query) ||
        order.contactPhone.toLowerCase().includes(query)
      );
    });
}

export async function getAdminOrderById(
  client: OrdersDbClient,
  orderId: string,
): Promise<AdminOrderDetail | null> {
  if (!z.string().uuid().safeParse(orderId).success) return null;

  const [orderRes, itemsRes, historyRes, invoiceRes] = await Promise.all([
    client
      .from("orders")
      .select(
        "id, order_number, status, payment_status, stock_deducted, stock_restored, cancellation_message, cancellation_email_status, cancellation_email_sent_at, cancellation_email_error, cancellation_email_attempts, contact_name, contact_email, contact_phone, address_line1, address_line2, city, state, pin_code, subtotal_paise, shipping_paise, total_paise, created_at",
      )
      .eq("id", orderId)
      .maybeSingle(),
    client
      .from("order_items")
      .select(
        "id, order_id, product_name, product_slug, variant_label, sku, unit_price_paise, quantity, line_total_paise",
      )
      .eq("order_id", orderId)
      .order("created_at", { ascending: true }),
    client
      .from("order_status_history")
      .select("id, from_status, to_status, note, created_at")
      .eq("order_id", orderId)
      .order("created_at", { ascending: false }),
    client
      .from("invoices")
      .select("id, invoice_number, gst_blocked, emailed_at, cancelled_at")
      .eq("order_id", orderId)
      .maybeSingle(),
  ]);

  if (orderRes.error) throw new Error(`Could not load order: ${orderRes.error.message}`);
  if (itemsRes.error) throw new Error(`Could not load order items: ${itemsRes.error.message}`);
  if (historyRes.error) throw new Error(`Could not load order history: ${historyRes.error.message}`);

  const row = orderRes.data as RawOrderRow | null;
  if (!row) return null;

  const rawInvoice = invoiceRes.error
    ? null
    : (invoiceRes.data as {
        id: string;
        invoice_number: string;
        gst_blocked: boolean;
        emailed_at: string | null;
        cancelled_at?: string | null;
      } | null);

  return {
    id: row.id,
    orderNumber: row.order_number,
    status: normalizeStatus(row.status),
    paymentStatus: normalizePaymentStatus(row.payment_status),
    stockDeducted: Boolean(row.stock_deducted),
    stockRestored: Boolean(row.stock_restored),
    cancellationMessage: row.cancellation_message ?? null,
    cancellationEmailStatus: normalizeCancellationEmailStatus(row.cancellation_email_status),
    cancellationEmailSentAt: row.cancellation_email_sent_at ?? null,
    cancellationEmailError: row.cancellation_email_error ?? null,
    cancellationEmailAttempts:
      typeof row.cancellation_email_attempts === "number" ? row.cancellation_email_attempts : 0,
    contactName: row.contact_name,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    addressLine1: row.address_line1,
    addressLine2: row.address_line2,
    city: row.city,
    state: row.state,
    pinCode: row.pin_code,
    subtotalPaise: row.subtotal_paise,
    shippingPaise: row.shipping_paise,
    totalPaise: row.total_paise,
    createdAt: row.created_at,
    invoice: rawInvoice
      ? {
          id: rawInvoice.id,
          invoiceNumber: rawInvoice.invoice_number,
          gstBlocked: Boolean(rawInvoice.gst_blocked),
          emailedAt: rawInvoice.emailed_at,
          cancelledAt: rawInvoice.cancelled_at ?? null,
        }
      : null,
    items: ((itemsRes.data ?? []) as RawOrderItemRow[]).map((item) => ({
      id: item.id,
      productName: item.product_name,
      productSlug: item.product_slug,
      variantLabel: item.variant_label,
      sku: item.sku,
      unitPricePaise: item.unit_price_paise,
      quantity: item.quantity,
      lineTotalPaise: item.line_total_paise,
    })),
    history: (
      (historyRes.data ?? []) as Array<{
        id: string;
        from_status: string | null;
        to_status: string;
        note: string | null;
        created_at: string;
      }>
    ).map((h) => ({
      id: h.id,
      fromStatus: h.from_status,
      toStatus: h.to_status,
      note: h.note,
      createdAt: h.created_at,
    })),
  };
}

export async function listCustomerOwnOrders(
  client: OrdersDbClient,
  userId: string,
): Promise<CustomerOrderSummary[]> {
  const { data: orderRows, error } = await client
    .from("orders")
    .select(
      "id, order_number, status, payment_status, cancellation_message, subtotal_paise, shipping_paise, total_paise, created_at",
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw new Error(`Could not load your orders: ${error.message}`);
  const rows = (orderRows ?? []) as RawOrderRow[];
  if (rows.length === 0) return [];

  const orderIds = rows.map((r) => r.id);
  const [{ data: itemRows, error: itemError }, invoiceRes] = await Promise.all([
    client
      .from("order_items")
      .select(
        "id, order_id, product_id, product_name, product_slug, variant_label, sku, unit_price_paise, quantity, line_total_paise",
      )
      .in("order_id", orderIds),
    client
      .from("invoices")
      .select("id, order_id, invoice_number, gst_blocked, emailed_at, cancelled_at")
      .in("order_id", orderIds),
  ]);

  if (itemError) throw new Error(`Could not load order items: ${itemError.message}`);

  const invoiceByOrder = new Map<string, OrderInvoiceSummary>();
  if (!invoiceRes.error && Array.isArray(invoiceRes.data)) {
    for (const inv of invoiceRes.data as Array<{
      id: string;
      order_id: string;
      invoice_number: string;
      gst_blocked: boolean;
      emailed_at: string | null;
      cancelled_at?: string | null;
    }>) {
      invoiceByOrder.set(inv.order_id, {
        id: inv.id,
        invoiceNumber: inv.invoice_number,
        gstBlocked: Boolean(inv.gst_blocked),
        emailedAt: inv.emailed_at,
        cancelledAt: inv.cancelled_at ?? null,
      });
    }
  }

  const itemsByOrder = new Map<string, OrderItemSnapshot[]>();
  for (const item of (itemRows ?? []) as RawOrderItemRow[]) {
    const list = itemsByOrder.get(item.order_id) ?? [];
    list.push({
      id: item.id,
      productId: item.product_id ?? null,
      productName: item.product_name,
      productSlug: item.product_slug,
      variantLabel: item.variant_label,
      sku: item.sku,
      unitPricePaise: item.unit_price_paise,
      quantity: item.quantity,
      lineTotalPaise: item.line_total_paise,
    });
    itemsByOrder.set(item.order_id, list);
  }

  return rows.map((row) => ({
    id: row.id,
    orderNumber: row.order_number,
    status: normalizeStatus(row.status),
    paymentStatus: normalizePaymentStatus(row.payment_status),
    subtotalPaise: row.subtotal_paise,
    shippingPaise: row.shipping_paise,
    totalPaise: row.total_paise,
    createdAt: row.created_at,
    cancellationMessage: row.cancellation_message ?? null,
    items: itemsByOrder.get(row.id) ?? [],
    invoice: invoiceByOrder.get(row.id) ?? null,
  }));
}
