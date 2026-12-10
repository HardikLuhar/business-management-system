export function roundCurrency(value: number): number {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export interface BillAmountInput {
  totalAmount: number;
  gstEnabled: boolean;
  gstPercent: number;
  lessAdvance: number;
}

export interface BillAmountResult {
  totalAmount: number;
  gstEnabled: boolean;
  gstPercent: number;
  gstAmount: number;
  finalAmount: number;
  lessAdvance: number;
  balanceAmount: number;
}

/**
 * Computes Bill GST, Final Amount, and Balance Due using the single source of truth:
 * - gstAmount = gstEnabled ? round(totalAmount * gstPercent / 100) : 0
 * - finalAmount = totalAmount + gstAmount
 * - balanceAmount = finalAmount - lessAdvance
 */
export function calculateBillAmounts(input: BillAmountInput): BillAmountResult {
  const totalAmount = roundCurrency(input.totalAmount);
  const gstEnabled = Boolean(input.gstEnabled);
  const gstPercent = gstEnabled ? Math.max(0, Number(input.gstPercent) || 0) : 0;
  const gstAmount = gstEnabled ? Math.round((totalAmount * gstPercent) / 100) : 0;
  const finalAmount = roundCurrency(totalAmount + gstAmount);
  const lessAdvance = roundCurrency(input.lessAdvance);
  const balanceAmount = roundCurrency(finalAmount - lessAdvance);

  return {
    totalAmount,
    gstEnabled,
    gstPercent,
    gstAmount,
    finalAmount,
    lessAdvance,
    balanceAmount,
  };
}

export interface BillDuesInput {
  finalAmount: number;
  lessAdvance?: number;
  payments: { amount: number }[];
}

export interface BillDuesSummary {
  recordedPayments: number;
  paidAmount: number;
  pendingAmount: number;
  paymentStatus: "Paid" | "Partial" | "Unpaid";
}

/**
 * Computes bill dues without ever counting lessAdvance twice:
 * pending = max(0, finalAmount - lessAdvance - recordedPayments)
 */
export function computeBillDues(input: BillDuesInput): BillDuesSummary {
  const finalAmount = roundCurrency(input.finalAmount);
  const lessAdvance = roundCurrency(input.lessAdvance ?? 0);
  const recordedPayments = roundCurrency(
    (input.payments || []).reduce((sum, p) => sum + (Number(p.amount) || 0), 0)
  );
  const paidAmount = roundCurrency(lessAdvance + recordedPayments);
  const pendingAmount = Math.max(0, roundCurrency(finalAmount - lessAdvance - recordedPayments));

  const paymentStatus: "Paid" | "Partial" | "Unpaid" =
    finalAmount <= 0 || pendingAmount <= 0
      ? "Paid"
      : paidAmount > 0
      ? "Partial"
      : "Unpaid";

  return {
    recordedPayments,
    paidAmount,
    pendingAmount,
    paymentStatus,
  };
}
