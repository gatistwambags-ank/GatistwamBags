import { formatINR } from "@/lib/money";
import { PAID_REFUND_NOTICE } from "@/lib/admin/orders";
import { renderNewsletterConfirmationHtml } from "@/lib/newsletter/template";
import { RESEND_FREE_LIMITS } from "@/lib/newsletter/types";
import { getResendEnv, type ResendEmailEnv } from "@/lib/server-env";

export { PAID_REFUND_NOTICE };

export interface OrderEmailItem {
  productName: string;
  variantLabel: string;
  sku: string | null;
  unitPricePaise: number;
  quantity: number;
  lineTotalPaise: number;
}

export interface OrderEmailPayload {
  orderId: string;
  orderNumber: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  pinCode: string;
  subtotalPaise: number;
  shippingPaise: number;
  totalPaise: number;
  items: OrderEmailItem[];
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildItemsTableHtml(items: OrderEmailItem[]): string {
  if (items.length === 0) {
    return "<p>See the admin dashboard for order items.</p>";
  }
  const rows = items
    .map(
      (item) =>
        `<tr>` +
        `<td style="padding:6px 8px;border-bottom:1px solid #e6e0e6;">${escapeHtml(item.productName)} (${escapeHtml(item.variantLabel)})${item.sku ? ` · ${escapeHtml(item.sku)}` : ""}</td>` +
        `<td style="padding:6px 8px;border-bottom:1px solid #e6e0e6;text-align:center;">${item.quantity}</td>` +
        `<td style="padding:6px 8px;border-bottom:1px solid #e6e0e6;text-align:right;">${escapeHtml(formatINR(item.lineTotalPaise))}</td>` +
        `</tr>`,
    )
    .join("");

  return (
    `<table style="width:100%;border-collapse:collapse;font-size:14px;">` +
    `<thead><tr>` +
    `<th style="padding:6px 8px;border-bottom:2px solid #24215f;text-align:left;">Item</th>` +
    `<th style="padding:6px 8px;border-bottom:2px solid #24215f;text-align:center;">Qty</th>` +
    `<th style="padding:6px 8px;border-bottom:2px solid #24215f;text-align:right;">Amount</th>` +
    `</tr></thead>` +
    `<tbody>${rows}</tbody></table>`
  );
}

function buildTotalsHtml(order: OrderEmailPayload): string {
  const shippingLabel = order.shippingPaise === 0 ? "Free" : formatINR(order.shippingPaise);
  return (
    `<p style="margin:12px 0 4px;">Subtotal: <strong>${escapeHtml(formatINR(order.subtotalPaise))}</strong></p>` +
    `<p style="margin:4px 0;">Shipping: <strong>${escapeHtml(shippingLabel)}</strong></p>` +
    `<p style="margin:6px 0;font-size:16px;">Total: <strong>${escapeHtml(formatINR(order.totalPaise))}</strong></p>`
  );
}

function buildAddressHtml(order: OrderEmailPayload): string {
  const line2 = order.addressLine2 ? `, ${escapeHtml(order.addressLine2)}` : "";
  return (
    `<p style="margin:4px 0;">${escapeHtml(order.addressLine1)}${line2}<br/>` +
    `${escapeHtml(order.city)}, ${escapeHtml(order.state)} – ${escapeHtml(order.pinCode)}</p>`
  );
}

export function buildStoreAlertEmailHtml(order: OrderEmailPayload): string {
  return (
    `<div style="font-family:sans-serif;color:#1e1b3a;max-width:600px;">` +
    `<h1 style="font-size:20px;color:#24215f;">New order ${escapeHtml(order.orderNumber)}</h1>` +
    `<p>Status: <strong>Pending</strong> · Payment: <strong>Unpaid</strong></p>` +
    `<h2 style="font-size:15px;margin-top:16px;">Customer</h2>` +
    `<p style="margin:4px 0;">${escapeHtml(order.contactName)}<br/>${escapeHtml(order.contactEmail)}<br/>${escapeHtml(order.contactPhone)}</p>` +
    `<h2 style="font-size:15px;margin-top:16px;">Delivery address</h2>` +
    buildAddressHtml(order) +
    `<h2 style="font-size:15px;margin-top:16px;">Items</h2>` +
    buildItemsTableHtml(order.items) +
    buildTotalsHtml(order) +
    `</div>`
  );
}

export function buildCustomerConfirmationEmailHtml(order: OrderEmailPayload): string {
  return (
    `<div style="font-family:sans-serif;color:#1e1b3a;max-width:600px;">` +
    `<h1 style="font-size:20px;color:#24215f;">Thank you for your order, ${escapeHtml(order.contactName)}!</h1>` +
    `<p>We received your order request <strong>${escapeHtml(order.orderNumber)}</strong>. Our team will contact you shortly to confirm your order and arrange payment. No money has been charged yet.</p>` +
    `<h2 style="font-size:15px;margin-top:16px;">Order summary</h2>` +
    buildItemsTableHtml(order.items) +
    buildTotalsHtml(order) +
    `<h2 style="font-size:15px;margin-top:16px;">Delivery address</h2>` +
    buildAddressHtml(order) +
    `<p style="margin-top:16px;font-size:13px;color:#5f5b73;">— Gatistwam</p>` +
    `</div>`
  );
}

async function sendResendEmail(
  env: ResendEmailEnv,
  fetchImpl: typeof fetch,
  payload: {
    to: string;
    replyTo: string;
    subject: string;
    html: string;
    idempotencyKey: string;
  },
): Promise<{ ok: boolean; error?: string }> {
  try {
    const response = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": payload.idempotencyKey,
      },
      body: JSON.stringify({
        from: env.ORDER_EMAIL_FROM,
        to: [payload.to],
        reply_to: payload.replyTo,
        subject: payload.subject,
        html: payload.html,
      }),
    });

    if (!response.ok) {
      return { ok: false, error: `Resend responded with status ${response.status}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

/**
 * Sends both the store alert email and customer confirmation email via the
 * Resend HTTP API. Never throws so email failures can never fail an order.
 */
export async function sendOrderEmails(
  order: OrderEmailPayload,
  options?: {
    env?: ResendEmailEnv | null;
    fetchImpl?: typeof fetch;
  },
): Promise<{ storeAlertSent: boolean; customerSent: boolean; skipped?: boolean }> {
  const emailEnv = options?.env !== undefined ? options.env : getResendEnv();
  if (!emailEnv) {
    console.warn("Order emails skipped: RESEND_API_KEY, ORDER_EMAIL_FROM, or ORDER_ALERT_EMAIL not set.");
    return { storeAlertSent: false, customerSent: false, skipped: true };
  }

  const fetchImpl = options?.fetchImpl ?? fetch;

  const [storeResult, customerResult] = await Promise.all([
    sendResendEmail(emailEnv, fetchImpl, {
      to: emailEnv.ORDER_ALERT_EMAIL,
      replyTo: order.contactEmail,
      subject: `New order ${order.orderNumber} (${formatINR(order.totalPaise)})`,
      html: buildStoreAlertEmailHtml(order),
      idempotencyKey: `order-alert-${order.orderId}`,
    }),
    sendResendEmail(emailEnv, fetchImpl, {
      to: order.contactEmail,
      replyTo: emailEnv.ORDER_ALERT_EMAIL,
      subject: `Order received: ${order.orderNumber} — Gatistwam`,
      html: buildCustomerConfirmationEmailHtml(order),
      idempotencyKey: `order-confirm-${order.orderId}`,
    }),
  ]);

  if (!storeResult.ok) {
    console.error("Store order alert email failed:", storeResult.error);
  }
  if (!customerResult.ok) {
    console.error("Customer order confirmation email failed:", customerResult.error);
  }

  return {
    storeAlertSent: storeResult.ok,
    customerSent: customerResult.ok,
  };
}

export async function sendInvoiceEmail({
  to,
  customerName,
  orderNumber,
  invoiceNumber,
  pdfBytes,
  idempotencyKey,
  env,
  fetchImpl = fetch,
}: {
  to: string;
  customerName: string;
  orderNumber: string;
  invoiceNumber: string;
  pdfBytes: Uint8Array;
  idempotencyKey: string;
  env?: ResendEmailEnv | null;
  fetchImpl?: typeof fetch;
}): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const emailEnv = env !== undefined ? env : getResendEnv();
  if (!emailEnv) {
    console.warn("Invoice email skipped: Resend env vars not set.");
    return { ok: false, skipped: true };
  }

  // Pure Web-standard base64 conversion (Cloudflare Workers compatible)
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < pdfBytes.length; i += chunkSize) {
    binary += String.fromCharCode(...pdfBytes.subarray(i, i + chunkSize));
  }
  const contentBase64 = btoa(binary);

  const html =
    `<div style="font-family:sans-serif;color:#1e1b3a;max-width:600px;">` +
    `<h1 style="font-size:20px;color:#24215f;">Invoice ${escapeHtml(invoiceNumber)}</h1>` +
    `<p>Hi ${escapeHtml(customerName)},</p>` +
    `<p>Your order <strong>${escapeHtml(orderNumber)}</strong> has been confirmed! Please find your invoice attached as a PDF.</p>` +
    `<p style="margin-top:16px;font-size:13px;color:#5f5b73;">— Gatistwam</p>` +
    `</div>`;

  try {
    const response = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${emailEnv.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        from: emailEnv.ORDER_EMAIL_FROM,
        to: [to],
        reply_to: emailEnv.ORDER_ALERT_EMAIL,
        subject: `Invoice ${invoiceNumber} for order ${orderNumber} — Gatistwam`,
        html,
        attachments: [
          {
            filename: `${invoiceNumber}.pdf`,
            content: contentBase64,
          },
        ],
      }),
    });

    if (!response.ok) {
      return { ok: false, error: `Resend responded with status ${response.status}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export interface OrderCancellationEmailPayload {
  orderId: string;
  orderNumber: string;
  contactName: string;
  contactEmail: string;
  paymentStatus: "unpaid" | "paid";
  subtotalPaise: number;
  shippingPaise: number;
  totalPaise: number;
  items: OrderEmailItem[];
  cancellationMessage?: string | null;
  invoiceNumber?: string | null;
}

export function buildOrderCancellationEmailHtml(order: OrderCancellationEmailPayload): string {
  const cleanMessage = order.cancellationMessage?.trim() ?? "";
  const messageHtml = cleanMessage
    ? `<div style="margin:16px 0;padding:12px 14px;background:#f8eff4;border-left:4px solid #a01c5c;border-radius:4px;">` +
      `<p style="margin:0 0 4px;font-size:13px;font-weight:bold;color:#24215f;">Message from Gatistwam</p>` +
      `<p style="margin:0;font-size:14px;color:#1e1b3a;">${escapeHtml(cleanMessage).replace(/\r?\n/g, "<br/>")}</p>` +
      `</div>`
    : "";

  const refundHtml =
    order.paymentStatus === "paid"
      ? `<p style="margin:12px 0;padding:10px 12px;background:#f3eff2;border-radius:4px;font-size:14px;color:#1e1b3a;">` +
        `<strong>Refund update:</strong> ${escapeHtml(PAID_REFUND_NOTICE)}</p>`
      : "";

  const invoiceHtml = order.invoiceNumber
    ? `<p style="margin:12px 0;font-size:13px;color:#5f5b73;">` +
      `Invoice <strong>${escapeHtml(order.invoiceNumber)}</strong> has been marked as cancelled.</p>`
    : "";

  const shippingLabel = order.shippingPaise === 0 ? "Free" : formatINR(order.shippingPaise);

  return (
    `<div style="font-family:sans-serif;color:#1e1b3a;max-width:600px;">` +
    `<h1 style="font-size:20px;color:#24215f;">Order cancelled: ${escapeHtml(order.orderNumber)}</h1>` +
    `<p>Hi ${escapeHtml(order.contactName)},</p>` +
    `<p>Your order <strong>${escapeHtml(order.orderNumber)}</strong> has been cancelled.</p>` +
    messageHtml +
    refundHtml +
    invoiceHtml +
    `<h2 style="font-size:15px;margin-top:16px;">Cancelled items</h2>` +
    buildItemsTableHtml(order.items) +
    `<p style="margin:12px 0 4px;">Subtotal: <strong>${escapeHtml(formatINR(order.subtotalPaise))}</strong></p>` +
    `<p style="margin:4px 0;">Shipping: <strong>${escapeHtml(shippingLabel)}</strong></p>` +
    `<p style="margin:6px 0;font-size:16px;">Total: <strong>${escapeHtml(formatINR(order.totalPaise))}</strong></p>` +
    `<p style="margin-top:16px;font-size:13px;color:#5f5b73;">Reply to this email if you have any questions.<br/>— Gatistwam</p>` +
    `</div>`
  );
}

export async function sendOrderCancellationEmail(
  order: OrderCancellationEmailPayload,
  options: {
    idempotencyKey: string;
    env?: ResendEmailEnv | null;
    fetchImpl?: typeof fetch;
  },
): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const emailEnv = options.env !== undefined ? options.env : getResendEnv();
  if (!emailEnv) {
    console.warn("Cancellation email skipped: Resend env vars not set.");
    return { ok: false, skipped: true };
  }

  const fetchImpl = options.fetchImpl ?? fetch;

  return sendResendEmail(emailEnv, fetchImpl, {
    to: order.contactEmail,
    replyTo: emailEnv.ORDER_ALERT_EMAIL,
    subject: `Order cancelled: ${order.orderNumber} — Gatistwam`,
    html: buildOrderCancellationEmailHtml(order),
    idempotencyKey: options.idempotencyKey,
  });
}

export async function sendNewsletterConfirmationEmail({
  to,
  confirmUrl,
  unsubscribeUrl,
  idempotencyKey,
  env,
  fetchImpl = fetch,
}: {
  to: string;
  confirmUrl: string;
  unsubscribeUrl: string;
  idempotencyKey: string;
  env?: ResendEmailEnv | null;
  fetchImpl?: typeof fetch;
}): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const emailEnv = env !== undefined ? env : getResendEnv();
  if (!emailEnv) {
    console.warn("Newsletter confirmation email skipped: Resend env vars not set.");
    return { ok: false, skipped: true };
  }

  return sendResendEmail(emailEnv, fetchImpl, {
    to,
    replyTo: emailEnv.ORDER_ALERT_EMAIL,
    subject: "Confirm your Gatistwam newsletter subscription",
    html: renderNewsletterConfirmationHtml({ confirmUrl, unsubscribeUrl }),
    idempotencyKey,
  });
}

export interface NewsletterBatchMessage {
  to: string;
  subject: string;
  html: string;
  unsubscribeApiUrl: string;
  idempotencyKey: string;
}

export async function sendNewsletterBatchEmails(
  messages: NewsletterBatchMessage[],
  options?: {
    env?: ResendEmailEnv | null;
    fetchImpl?: typeof fetch;
  },
): Promise<{ sentCount: number; failedCount: number; skipped?: boolean; errors: string[] }> {
  const emailEnv = options?.env !== undefined ? options.env : getResendEnv();
  if (!emailEnv) {
    console.warn("Newsletter batch skipped: Resend env vars not set.");
    return { sentCount: 0, failedCount: messages.length, skipped: true, errors: [] };
  }

  const fetchImpl = options?.fetchImpl ?? fetch;
  const chunkSize = RESEND_FREE_LIMITS.batchSize;
  let sentCount = 0;
  let failedCount = 0;
  const errors: string[] = [];

  for (let i = 0; i < messages.length; i += chunkSize) {
    const chunk = messages.slice(i, i + chunkSize);
    const body = chunk.map((msg) => ({
      from: emailEnv.ORDER_EMAIL_FROM,
      to: [msg.to],
      reply_to: emailEnv.ORDER_ALERT_EMAIL,
      subject: msg.subject,
      html: msg.html,
      headers: {
        "List-Unsubscribe": `<${msg.unsubscribeApiUrl}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    }));

    try {
      const response = await fetchImpl("https://api.resend.com/emails/batch", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${emailEnv.RESEND_API_KEY}`,
          "Content-Type": "application/json",
          "Idempotency-Key": chunk[0]?.idempotencyKey ?? `nl-batch-${i}`,
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        failedCount += chunk.length;
        errors.push(`Batch ${Math.floor(i / chunkSize) + 1}: Resend status ${response.status}`);
      } else {
        sentCount += chunk.length;
      }
    } catch (err) {
      failedCount += chunk.length;
      errors.push(
        `Batch ${Math.floor(i / chunkSize) + 1}: ${err instanceof Error ? err.message : "Network error"}`,
      );
    }
  }

  return { sentCount, failedCount, errors };
}
