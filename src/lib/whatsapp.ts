/**
 * Formats a phone number for wa.me links (defaults to +91 if 10 digits).
 */
export function formatWhatsAppPhone(phone?: string | null): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function openWhatsAppShare(message: string, phone?: string | null) {
  const cleanPhone = formatWhatsAppPhone(phone);
  const encoded = encodeURIComponent(message);
  const url = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
  window.open(url, "_blank", "noopener,noreferrer");
}

export function buildQuotationWhatsAppMessage(params: {
  companyName: string;
  quotationNumber: string;
  clientName: string;
  eventType?: string;
  venue?: string;
  days: { date: string; sessions: { time: string; guests: number; ratePerPerson: number }[] }[];
  totalAmount: number;
  showPricingTotal: boolean;
}): string {
  const lines: string[] = [];
  lines.push(`*${params.companyName || "Catering & Decoration"}*`);
  lines.push(`*Quotation #${params.quotationNumber}*`);
  lines.push(`Dear ${params.clientName},`);
  if (params.eventType) lines.push(`Event: ${params.eventType}`);
  if (params.venue) lines.push(`Venue: ${params.venue}`);

  if (params.days.length > 0) {
    lines.push("");
    lines.push("*Event Schedule:*");
    for (const day of params.days) {
      const dateStr = day.date
        ? new Date(day.date + "T00:00:00").toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })
        : "";
      for (const s of day.sessions) {
        lines.push(`• ${dateStr} (${s.time}) — ${s.guests} guests`);
      }
    }
  }

  if (params.showPricingTotal && params.totalAmount > 0) {
    lines.push("");
    lines.push(`*Estimated Total:* ₹${params.totalAmount.toLocaleString("en-IN")}`);
  }

  lines.push("");
  lines.push("Thank you for considering us! Please let us know if you would like any changes.");
  return lines.join("\n");
}

export function buildBillWhatsAppMessage(params: {
  companyName: string;
  billNumber: string;
  billDate: string;
  customerName: string;
  finalAmount: number;
  paidAmount: number;
  pendingAmount: number;
  upiId?: string | null;
}): string {
  const lines: string[] = [];
  lines.push(`*${params.companyName || "Invoice"}*`);
  lines.push(`*Bill #${params.billNumber}* (${params.billDate})`);
  lines.push(`Dear ${params.customerName},`);
  lines.push("");
  lines.push(`*Bill Amount:* ₹${params.finalAmount.toLocaleString("en-IN")}`);
  if (params.paidAmount > 0) {
    lines.push(`*Paid:* ₹${params.paidAmount.toLocaleString("en-IN")}`);
  }
  lines.push(
    params.pendingAmount > 0
      ? `*Pending Balance:* ₹${params.pendingAmount.toLocaleString("en-IN")}`
      : `*Status:* Paid in Full ✓`
  );

  if (params.pendingAmount > 0 && params.upiId) {
    lines.push("");
    lines.push(`UPI ID: ${params.upiId}`);
  }

  lines.push("");
  lines.push("Thank you for your business!");
  return lines.join("\n");
}

export function buildFarmhouseQuotationWhatsAppMessage(params: {
  companyName: string;
  quotationNumber: string;
  clientName: string;
  propertyName: string;
  checkInDate: string;
  checkInTime: string;
  checkOutDate: string;
  checkOutTime: string;
  guests: number;
  totalAmount: number;
}): string {
  const lines: string[] = [];
  lines.push(`*${params.companyName || "Farmhouse Bookings"}*`);
  lines.push(`*Farmhouse Quotation #${params.quotationNumber}*`);
  lines.push(`Dear ${params.clientName},`);
  lines.push(`Property: ${params.propertyName}`);
  lines.push(`Check-in: ${params.checkInDate} at ${params.checkInTime}`);
  lines.push(`Check-out: ${params.checkOutDate} at ${params.checkOutTime}`);
  if (params.guests > 0) lines.push(`Guests: ${params.guests}`);
  lines.push("");
  lines.push(`*Estimated Total:* ₹${params.totalAmount.toLocaleString("en-IN")}`);
  lines.push("");
  lines.push("Thank you for your enquiry! Please let us know if you'd like to confirm your booking.");
  return lines.join("\n");
}
