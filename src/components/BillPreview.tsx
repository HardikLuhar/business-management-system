"use client";

interface BillItemData {
  description: string;
  quantity: number;
  rate: number;
  amount: number;
  orderIndex: number;
}

interface BillPreviewProps {
  companySettings: Record<string, string | null>;
  billNumber: string;
  billDate: string;
  customerName: string;
  customerAddress: string;
  items: BillItemData[];
  totalAmount: number;
  lessAdvance: number;
  balanceAmount: number;
  gstEnabled: boolean;
  gstPercent: number;
  gstAmount: number;
  finalAmount: number;
  isDirectTotal?: boolean;
  amountInWords: string;
}

export function BillPreview(props: BillPreviewProps) {
  const {
    companySettings,
    billNumber,
    billDate,
    customerName,
    customerAddress,
    items,
    totalAmount,
    lessAdvance,
    balanceAmount,
    gstEnabled,
    gstPercent,
    gstAmount,
    finalAmount,
    isDirectTotal = false,
    amountInWords,
  } = props;

  const formatDate = (dateStr: string) => {
    if (!dateStr) return "";
    const d = new Date(dateStr + "T00:00:00");
    return d.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  const sectionBorder = "1px solid #d1d5db";
  const cellPadding = "10px 12px";

  return (
    <div
      id="bill-preview"
      style={{
        fontFamily: "'Inter', 'Segoe UI', sans-serif",
        backgroundColor: "#ffffff",
        color: "#111827",
        maxWidth: "800px",
        margin: "0 auto",
        border: "1px solid #e5e7eb",
      }}
    >
      {/* ===== COMPANY HEADER ===== */}
      <div
        className="pdf-avoid-break"
        style={{
          padding: "28px 32px 20px",
          borderBottom: "3px solid #be123c",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ flex: 1 }}>
            <h1
              style={{
                fontSize: "26px",
                fontWeight: 800,
                color: "#be123c",
                margin: 0,
                letterSpacing: "-0.5px",
              }}
            >
              {companySettings.companyName || "My Company"}
            </h1>
            {companySettings.address && (
              <p style={{ fontSize: "13px", color: "#4b5563", margin: "4px 0 0", lineHeight: 1.5 }}>
                {companySettings.address}
              </p>
            )}
            <div style={{ display: "flex", gap: "16px", marginTop: "6px", flexWrap: "wrap" }}>
              {companySettings.contact1 && (
                <span style={{ fontSize: "13px", color: "#4b5563" }}>📞 {companySettings.contact1}</span>
              )}
              {companySettings.contact2 && (
                <span style={{ fontSize: "13px", color: "#4b5563" }}>📞 {companySettings.contact2}</span>
              )}
              {companySettings.gst && (
                <span style={{ fontSize: "13px", color: "#4b5563", fontWeight: 600 }}>
                  GSTIN: {companySettings.gst}
                </span>
              )}
            </div>
          </div>
          {companySettings.logo && (
            <img
              src={companySettings.logo}
              alt="Logo"
              style={{ height: "72px", width: "auto", objectFit: "contain" }}
            />
          )}
        </div>
      </div>

      {/* ===== INVOICE TITLE BAR ===== */}
      <div
        className="pdf-avoid-break"
        style={{
          backgroundColor: "#fef2f2",
          padding: "10px 32px",
          textAlign: "center",
          borderBottom: sectionBorder,
        }}
      >
        <h2
          style={{
            fontSize: "18px",
            fontWeight: 700,
            letterSpacing: "3px",
            textTransform: "uppercase",
            color: "#be123c",
            margin: 0,
          }}
        >
          Invoice / Bill
        </h2>
      </div>

      {/* ===== BILL INFO + CUSTOMER DETAILS ===== */}
      <div
        className="pdf-avoid-break"
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          borderBottom: sectionBorder,
        }}
      >
        {/* Left: Bill info */}
        <div style={{ padding: "16px 32px", borderRight: sectionBorder }}>
          <h3
            style={{
              fontSize: "11px",
              fontWeight: 700,
              color: "#9ca3af",
              textTransform: "uppercase",
              letterSpacing: "1px",
              margin: "0 0 8px",
            }}
          >
            Bill Details
          </h3>
          <table style={{ fontSize: "14px", lineHeight: 1.8 }}>
            <tbody>
              <tr>
                <td style={{ color: "#6b7280", paddingRight: "12px", fontWeight: 500 }}>Bill No:</td>
                <td style={{ color: "#111827", fontWeight: 700 }}>{billNumber || "—"}</td>
              </tr>
              <tr>
                <td style={{ color: "#6b7280", paddingRight: "12px", fontWeight: 500 }}>Date:</td>
                <td style={{ color: "#111827", fontWeight: 600 }}>{formatDate(billDate)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Right: Customer */}
        <div style={{ padding: "16px 32px" }}>
          <h3
            style={{
              fontSize: "11px",
              fontWeight: 700,
              color: "#9ca3af",
              textTransform: "uppercase",
              letterSpacing: "1px",
              margin: "0 0 8px",
            }}
          >
            Bill To
          </h3>
          <p style={{ fontSize: "15px", fontWeight: 700, color: "#111827", margin: "0 0 2px" }}>
            {customerName || "—"}
          </p>
          {customerAddress && (
            <p style={{ fontSize: "13px", color: "#4b5563", margin: 0, lineHeight: 1.5 }}>
              {customerAddress}
            </p>
          )}
        </div>
      </div>

      {/* ===== ITEMS TABLE ===== */}
      <div style={{ padding: "0" }}>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: "14px",
          }}
        >
          <thead>
            <tr style={{ backgroundColor: "#f9fafb" }}>
              <th
                style={{
                  padding: cellPadding,
                  textAlign: "center",
                  fontWeight: 700,
                  fontSize: "11px",
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                  color: "#6b7280",
                  borderBottom: "2px solid #d1d5db",
                  width: "50px",
                }}
              >
                Sr.
              </th>
              <th
                style={{
                  padding: cellPadding,
                  textAlign: "left",
                  fontWeight: 700,
                  fontSize: "11px",
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                  color: "#6b7280",
                  borderBottom: "2px solid #d1d5db",
                }}
              >
                Description
              </th>
              {!isDirectTotal && (
                <>
                  <th
                    style={{
                      padding: cellPadding,
                      textAlign: "center",
                      fontWeight: 700,
                      fontSize: "11px",
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                      color: "#6b7280",
                      borderBottom: "2px solid #d1d5db",
                      width: "80px",
                    }}
                  >
                    Qty
                  </th>
                  <th
                    style={{
                      padding: cellPadding,
                      textAlign: "right",
                      fontWeight: 700,
                      fontSize: "11px",
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                      color: "#6b7280",
                      borderBottom: "2px solid #d1d5db",
                      width: "100px",
                    }}
                  >
                    Rate
                  </th>
                  <th
                    style={{
                      padding: cellPadding,
                      textAlign: "right",
                      fontWeight: 700,
                      fontSize: "11px",
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                      color: "#6b7280",
                      borderBottom: "2px solid #d1d5db",
                      width: "120px",
                    }}
                  >
                    Amount
                  </th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {items.map((item, i) => (
              <tr key={i} className="pdf-avoid-break" style={{ borderBottom: "1px solid #f3f4f6" }}>
                <td style={{ padding: cellPadding, textAlign: "center", color: "#9ca3af" }}>
                  {i + 1}
                </td>
                <td style={{ padding: cellPadding, color: "#1f2937", fontWeight: 500 }}>
                  {item.description || "—"}
                </td>
                {!isDirectTotal && (
                  <>
                    <td style={{ padding: cellPadding, textAlign: "center", color: "#374151" }}>
                      {item.quantity}
                    </td>
                    <td style={{ padding: cellPadding, textAlign: "right", color: "#374151" }}>
                      ₹{item.rate.toLocaleString("en-IN")}
                    </td>
                    <td style={{ padding: cellPadding, textAlign: "right", color: "#111827", fontWeight: 600 }}>
                      ₹{item.amount.toLocaleString("en-IN")}
                    </td>
                  </>
                )}
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td colSpan={isDirectTotal ? 2 : 5} style={{ padding: "24px", textAlign: "center", color: "#9ca3af" }}>
                  No items added
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* ===== TOTALS SECTION ===== */}
      <div
        className="pdf-avoid-break"
        style={{
          borderTop: "2px solid #d1d5db",
          padding: "16px 32px",
          borderBottom: sectionBorder,
        }}
      >
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <div style={{ width: "320px" }}>
            {/* Total Amount */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "6px 0",
                fontSize: "14px",
              }}
            >
              <span style={{ color: "#374151", fontWeight: 500 }}>Total Amount</span>
              <span style={{ color: "#111827", fontWeight: 600 }}>
                ₹{totalAmount.toLocaleString("en-IN")}
              </span>
            </div>

            {/* Less Advance */}
            {lessAdvance > 0 && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  padding: "6px 0",
                  fontSize: "14px",
                }}
              >
                <span style={{ color: "#374151", fontWeight: 500 }}>Less Advance</span>
                <span style={{ color: "#dc2626", fontWeight: 600 }}>
                  − ₹{lessAdvance.toLocaleString("en-IN")}
                </span>
              </div>
            )}

            {/* Balance */}
            {lessAdvance > 0 && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  padding: "6px 0",
                  fontSize: "14px",
                  borderTop: "1px solid #e5e7eb",
                }}
              >
                <span style={{ color: "#374151", fontWeight: 500 }}>Balance Amount</span>
                <span style={{ color: "#111827", fontWeight: 600 }}>
                  ₹{balanceAmount.toLocaleString("en-IN")}
                </span>
              </div>
            )}

            {/* GST */}
            {gstEnabled && gstPercent > 0 && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  padding: "6px 0",
                  fontSize: "14px",
                }}
              >
                <span style={{ color: "#374151", fontWeight: 500 }}>GST ({gstPercent}%)</span>
                <span style={{ color: "#111827", fontWeight: 600 }}>
                  ₹{gstAmount.toLocaleString("en-IN")}
                </span>
              </div>
            )}

            {/* Grand / Final Total */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "10px 0 6px",
                borderTop: "2px solid #be123c",
                marginTop: "4px",
                fontSize: "17px",
              }}
            >
              <span style={{ color: "#111827", fontWeight: 700 }}>
                {gstEnabled ? "Final Amount" : "Grand Total"}
              </span>
              <span style={{ color: "#be123c", fontWeight: 800, fontSize: "19px" }}>
                ₹{finalAmount.toLocaleString("en-IN")}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ===== AMOUNT IN WORDS ===== */}
      {amountInWords && (
        <div
          className="pdf-avoid-break"
          style={{
            padding: "12px 32px",
            backgroundColor: "#fef2f2",
            borderBottom: sectionBorder,
          }}
        >
          <p style={{ fontSize: "13px", color: "#374151", margin: 0 }}>
            <span style={{ fontWeight: 700, color: "#111827" }}>Amount in Words: </span>
            <span style={{ fontStyle: "italic" }}>{amountInWords}</span>
          </p>
        </div>
      )}

      {/* ===== FOOTER: Bank Details (60%) + Signature (40%) ===== */}
      <div
        className="pdf-avoid-break"
        style={{
          display: "grid",
          gridTemplateColumns: "60% 40%",
          borderTop: sectionBorder,
          minHeight: "140px",
        }}
      >
        {/* Left: Bank Details & QR Code */}
        <div style={{ padding: "16px 32px", borderRight: sectionBorder, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "16px" }}>
            <div>
              <h3
                style={{
                  fontSize: "11px",
                  fontWeight: 700,
                  color: "#9ca3af",
                  textTransform: "uppercase",
                  letterSpacing: "1px",
                  margin: "0 0 8px",
                }}
              >
                Bank / Payment Details
              </h3>
              <table style={{ fontSize: "13px", lineHeight: 1.9, color: "#374151" }}>
                <tbody>
                  {companySettings.bankName && (
                    <tr>
                      <td style={{ fontWeight: 500, paddingRight: "12px", color: "#6b7280" }}>Bank:</td>
                      <td style={{ fontWeight: 600, color: "#111827" }}>{companySettings.bankName}</td>
                    </tr>
                  )}
                  {companySettings.accountHolderName && (
                    <tr>
                      <td style={{ fontWeight: 500, paddingRight: "12px", color: "#6b7280" }}>A/C Holder:</td>
                      <td style={{ fontWeight: 600, color: "#111827" }}>{companySettings.accountHolderName}</td>
                    </tr>
                  )}
                  {companySettings.accountNumber && (
                    <tr>
                      <td style={{ fontWeight: 500, paddingRight: "12px", color: "#6b7280" }}>A/C No:</td>
                      <td style={{ fontWeight: 600, color: "#111827" }}>{companySettings.accountNumber}</td>
                    </tr>
                  )}
                  {companySettings.ifscCode && (
                    <tr>
                      <td style={{ fontWeight: 500, paddingRight: "12px", color: "#6b7280" }}>IFSC:</td>
                      <td style={{ fontWeight: 600, color: "#111827" }}>{companySettings.ifscCode}</td>
                    </tr>
                  )}
                  {companySettings.branchName && (
                    <tr>
                      <td style={{ fontWeight: 500, paddingRight: "12px", color: "#6b7280" }}>Branch:</td>
                      <td style={{ fontWeight: 600, color: "#111827" }}>{companySettings.branchName}</td>
                    </tr>
                  )}
                  {companySettings.upiId && (
                    <tr>
                      <td style={{ fontWeight: 500, paddingRight: "12px", color: "#6b7280" }}>UPI:</td>
                      <td style={{ fontWeight: 600, color: "#111827" }}>{companySettings.upiId}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {companySettings.paymentQrCode && (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: "8px" }}>
                <img
                  src={companySettings.paymentQrCode}
                  alt="Payment QR Code"
                  style={{ width: "90px", height: "90px", objectFit: "contain", border: "1px solid #e5e7eb", padding: "4px", borderRadius: "8px", backgroundColor: "#ffffff" }}
                />
                <span style={{ fontSize: "10px", color: "#6b7280", marginTop: "4px", fontWeight: 600 }}>Scan to Pay</span>
              </div>
            )}
          </div>

          {companySettings.paymentInstructions && (
            <div style={{ borderTop: "1px dashed #e5e7eb", marginTop: "12px", paddingTop: "8px" }}>
              <p style={{ fontSize: "11.5px", color: "#4b5563", margin: 0, fontStyle: "italic", lineHeight: "1.4" }}>
                <span style={{ fontWeight: 600, color: "#374151", fontStyle: "normal" }}>Note: </span>
                {companySettings.paymentInstructions}
              </p>
            </div>
          )}
        </div>

        {/* Right: Signature */}
        <div
          style={{
            padding: "16px 32px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "flex-end",
          }}
        >
          {companySettings.signatureImage && (
            <img
              src={companySettings.signatureImage}
              alt="Signature"
              style={{
                height: "60px",
                width: "auto",
                objectFit: "contain",
                marginBottom: "8px",
              }}
            />
          )}
          <div
            style={{
              borderTop: "1px solid #9ca3af",
              paddingTop: "6px",
              width: "160px",
              textAlign: "center",
            }}
          >
            <p style={{ fontSize: "12px", fontWeight: 600, color: "#6b7280", margin: 0 }}>
              Authorized Signature
            </p>
          </div>
        </div>
      </div>

      {/* ===== COMPANY FOOTER ===== */}
      {companySettings.footerText && (
        <div
          className="pdf-avoid-break"
          style={{
            padding: "10px 32px",
            textAlign: "center",
            backgroundColor: "#f9fafb",
            borderTop: sectionBorder,
          }}
        >
          <p style={{ fontSize: "11px", color: "#9ca3af", margin: 0 }}>{companySettings.footerText}</p>
        </div>
      )}
    </div>
  );
}
