/**
 * Business-level job contracts — infrastructure-agnostic.
 * BullMQ (Node) and Cloudflare Queues adapters both speak this shape.
 */
export const QUEUES = ["xero", "email", "push", "documents", "rewards", "console", "schedule"] as const;
export type QueueName = (typeof QUEUES)[number];

export type Jobs = {
  xero:
    | { kind: "create_quote"; quoteId: string }
    | { kind: "send_quote"; quoteId: string }
    | { kind: "accept_quote"; quoteId: string }
    | { kind: "decline_quote"; quoteId: string }
    | { kind: "record_payment"; orderId: string }
    | { kind: "sync_items" }
    | { kind: "sync_contact"; businessId: string };
  email: { to: string; subject: string; text: string; html?: string; attachments?: { filename: string; key: string }[] };
  push: { userIds: string[]; title: string; body: string; link?: string; marketing?: boolean; templateCode?: string };
  documents: { kind: "warranty_certificate"; registrationId: string } | { kind: "qr_sheet"; equipmentIds: string[]; requestedBy: string };
  rewards:
    | { kind: "loyalty_from_invoice"; xeroInvoiceId: string; businessId: string; lines: { productId: string; qty: number }[]; credit: boolean }
    | { kind: "commission_from_order"; orderId: string }
    | { kind: "referral_check"; businessId: string }
    // v3.3 rewards engine (services/rewards-engine.ts) — handled on Node AND the Cloudflare consumer.
    | { kind: "v33_invoice_paid"; xeroInvoiceId: string; businessId: string; subTotalExGstCents: number; orderId: string | null }
    | { kind: "v33_invoice_credited"; xeroInvoiceId: string; reason: string }
    | { kind: "v33_event"; event: string; accountId: string; sourceRef: string; targetRef?: string | null; amountExGstCents?: number };
  console: { kind: "snapshot_side_effects"; consolePrinterId: string; previous: unknown; next: unknown };
  schedule: { kind: string };
};

export type EnqueueOpts = { delay?: number; jobId?: string };

export type JobBackend = {
  enqueue: <N extends QueueName>(name: N, data: Jobs[N], opts?: EnqueueOpts) => Promise<unknown>;
  hit: (key: string, limit: number, windowSeconds: number) => Promise<boolean>;
};
