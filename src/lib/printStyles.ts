/**
 * Shared print CSS styles for Bill and Quotation previews.
 * Injected into print windows and used by html2pdf.js for intelligent page breaking.
 */

export const billPrintStyles = `
@media print {
  @page {
    size: A4;
    margin: 12mm;
  }
}

/* ===== BILL PRINT STYLES ===== */

/* Company header — never split */
.bill-company-header {
  break-inside: avoid;
  page-break-inside: avoid;
}

/* Invoice title bar — never split */
.bill-title-bar {
  break-inside: avoid;
  page-break-inside: avoid;
}

/* Bill info + customer details — never split */
.bill-info-customer {
  break-inside: avoid;
  page-break-inside: avoid;
}

/* Items table: repeat header on every page */
.bill-items-table thead {
  display: table-header-group;
}

/* Items table: never split a single row */
.bill-items-table tbody tr {
  break-inside: avoid;
  page-break-inside: avoid;
}

/* Totals section — never split */
.bill-totals-section {
  break-inside: avoid;
  page-break-inside: avoid;
}

/* Amount in words — never split */
.bill-amount-words {
  break-inside: avoid;
  page-break-inside: avoid;
}

/* Footer: bank details + signature — never split */
.bill-footer-section {
  break-inside: avoid;
  page-break-inside: avoid;
}

/* Company footer — never split */
.bill-company-footer {
  break-inside: avoid;
  page-break-inside: avoid;
}

/* Keep totals + amount-in-words + footer together when possible */
.bill-totals-footer-group {
  break-inside: avoid;
  page-break-inside: avoid;
}
`;

export const quotationPrintStyles = `
@media print {
  @page {
    size: A4;
    margin: 12mm;
  }
}

/* ===== QUOTATION PRINT STYLES ===== */

/* Company header — never split */
.quotation-header {
  break-inside: avoid;
  page-break-inside: avoid;
}

/* Quotation title — never split */
.quotation-title {
  break-inside: avoid;
  page-break-inside: avoid;
}

/* Client & event info — never split */
.quotation-client-event {
  break-inside: avoid;
  page-break-inside: avoid;
}

/* Session block — keep entire session together */
.quotation-session-block {
  break-inside: avoid;
  page-break-inside: avoid;
}

/* Exception: large sessions that overflow — allow breaking */
.quotation-session-block.session-overflow {
  break-inside: auto;
  page-break-inside: auto;
}

/* Individual session chunk within overflow — avoid breaking */
.quotation-session-chunk {
  break-inside: avoid;
  page-break-inside: avoid;
}

/* Decoration section — never split */
.quotation-decoration-section {
  break-inside: avoid;
  page-break-inside: avoid;
}

/* Decoration table: repeat header */
.quotation-decoration-table thead {
  display: table-header-group;
}

/* Decoration table rows: never split */
.quotation-decoration-table tbody tr {
  break-inside: avoid;
  page-break-inside: avoid;
}

/* Additional charges — never split */
.quotation-charges {
  break-inside: avoid;
  page-break-inside: avoid;
}

/* Grand total — never split */
.quotation-total {
  break-inside: avoid;
  page-break-inside: avoid;
}

/* Notes — never split */
.quotation-notes {
  break-inside: avoid;
  page-break-inside: avoid;
}

/* Terms — never split */
.quotation-terms {
  break-inside: avoid;
  page-break-inside: avoid;
}

/* Footer — never split */
.quotation-footer {
  break-inside: avoid;
  page-break-inside: avoid;
}

/* Orphan/widow control */
.quotation-session-block p,
.quotation-notes p,
.quotation-terms p {
  orphans: 3;
  widows: 3;
}
`;
