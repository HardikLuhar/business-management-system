"use client";

import { quotationPrintStyles } from "@/lib/printStyles";

interface SelectedItem {
  foodItemId: number;
  gujaratiName: string;
  englishName: string | null;
  categoryName: string;
  orderIndex: number;
  isCustom?: boolean;
  customName?: string;
  customCategoryName?: string;
}

interface SessionData {
  time: string;
  guests: number;
  ratePerPerson: number;
  items: SelectedItem[];
}

interface DayData {
  date: string;
  sessions: SessionData[];
}

interface DecorationItemData {
  name: string;
  quantity: number;
  price: number;
}

interface QuotationPreviewProps {
  companySettings: Record<string, string | null>;
  clientName: string;
  clientContact: string;
  venue: string;
  eventAddress: string;
  eventType: string;
  notes: string;
  days: DayData[];
  decorationCharge: number;
  decorationItems?: DecorationItemData[] | string;
  liveCounterCharge: number;
  otherCharges: number;
  otherChargesNote: string;
  extraNotes: string;
  terms: string;
  totalAmount: number;
  showPricingTotal: boolean;
  quotationNumber?: string;
  quotationType?: string;
}

export function QuotationPreview(props: QuotationPreviewProps) {
  const {
    companySettings,
    clientName,
    clientContact,
    venue,
    eventAddress,
    eventType,
    days,
    decorationCharge,
    liveCounterCharge,
    otherCharges,
    otherChargesNote,
    extraNotes,
    terms,
    totalAmount,
    showPricingTotal,
    quotationNumber,
    quotationType = "Catering + Decoration",
  } = props;

  // Parse decoration items
  const parsedDecorationItems: DecorationItemData[] = (() => {
    if (!props.decorationItems) return [];
    if (typeof props.decorationItems === 'string') {
      try { return JSON.parse(props.decorationItems); } catch { return []; }
    }
    return props.decorationItems;
  })();

  const formatDate = (dateStr: string) => {
    if (!dateStr) return "";
    const d = new Date(dateStr + "T00:00:00");
    return d.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  const allSessions: { date: string; session: SessionData }[] = [];
  days.forEach((day) => {
    day.sessions.forEach((session) => {
      if (day.date) {
        allSessions.push({ date: day.date, session });
      }
    });
  });

  // Max items per chunk for session overflow
  const ITEMS_PER_CHUNK = 25;
  const SESSION_OVERFLOW_THRESHOLD = 30;

  return (
    <div
      id="quotation-preview"
      className="rounded-2xl shadow-2xl overflow-hidden max-w-[800px] mx-auto"
      style={{ fontFamily: "'Inter', 'Segoe UI', sans-serif", backgroundColor: '#ffffff', color: '#111827' }}
    >
      {/* Print CSS for page-break control */}
      <style dangerouslySetInnerHTML={{ __html: quotationPrintStyles }} />
      {/* Header */}
      <div className="quotation-header px-8 py-6" style={{ background: 'linear-gradient(to right, #be123c, #f43f5e)', color: '#ffffff' }}>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">{companySettings.companyName || "My Company"}</h1>
            <p className="text-base mt-1" style={{ color: '#ffe4e6' }}>{companySettings.address}</p>
          </div>
          {companySettings.logo && (
            <img src={companySettings.logo} alt="Logo" className="h-20 w-auto" />
          )}
        </div>
        <div className="flex gap-6 mt-3 text-base" style={{ color: '#ffe4e6' }}>
          {companySettings.contact1 && <span>📞 {companySettings.contact1}</span>}
          {companySettings.contact2 && <span>📞 {companySettings.contact2}</span>}
          {companySettings.gst && <span>GST: {companySettings.gst}</span>}
        </div>
      </div>

      {/* Quotation Title */}
      <div className="quotation-title text-center py-4 border-b-2" style={{ borderColor: '#ffe4e6' }}>
        <h2 className="text-xl font-bold tracking-wider uppercase" style={{ color: '#be123c' }}>Quotation</h2>
        {quotationNumber && (
          <p className="text-base mt-1" style={{ color: '#6b7280' }}>#{quotationNumber}</p>
        )}
        <p className="text-sm mt-1" style={{ color: '#9ca3af' }}>
          Date: {new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
        </p>
      </div>

      {/* Client & Event Info */}
      <div className="quotation-client-event grid grid-cols-2 gap-6 px-8 py-5 border-b" style={{ borderColor: '#f3f4f6' }}>
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider mb-2" style={{ color: '#9ca3af' }}>Client Details</h3>
          <p className="text-base font-semibold" style={{ color: '#111827' }}>{clientName}</p>
          {clientContact && <p className="text-base" style={{ color: '#4b5563' }}>📞 {clientContact}</p>}
          {eventAddress && <p className="text-base mt-1" style={{ color: '#4b5563' }}>{eventAddress}</p>}
        </div>
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider mb-2" style={{ color: '#9ca3af' }}>Event Details</h3>
          {eventType && <p className="text-base" style={{ color: '#374151' }}><span className="font-medium">Type:</span> {eventType}</p>}
          {venue && <p className="text-base" style={{ color: '#374151' }}><span className="font-medium">Venue:</span> {venue}</p>}
          {Array.from(new Set(days.filter(d => d.date).map(d => d.date))).map((date, i) => (
            <p key={i} className="text-base" style={{ color: '#374151' }}>
              <span className="font-medium">{formatDate(date)}</span>
            </p>
          ))}
        </div>
      </div>

      {/* Per-Session Blocks */}
      {quotationType !== "Decoration Only" && allSessions.map(({ date, session }, idx) => {
        const isOverflow = session.items.length > SESSION_OVERFLOW_THRESHOLD;

        // Build the session header JSX (reused for continuation headers)
        const renderSessionHeader = (continued: boolean) => (
          <div className="flex items-center gap-4 mb-4 rounded-xl px-4 py-3" style={{ backgroundColor: '#fff1f2' }}>
            <div className="flex-1 flex items-center gap-6 text-base">
              <div>
                <span className="text-sm uppercase" style={{ color: '#6b7280' }}>Date</span>
                <p className="font-semibold" style={{ color: '#1f2937' }}>{formatDate(date)}</p>
              </div>
              <div>
                <span className="text-sm uppercase" style={{ color: '#6b7280' }}>Time</span>
                <p className="font-semibold" style={{ color: '#1f2937' }}>
                  {session.time}{continued ? " (Continued)" : ""}
                </p>
              </div>
              <div>
                <span className="text-sm uppercase" style={{ color: '#6b7280' }}>Persons</span>
                <p className="font-semibold" style={{ color: '#be123c' }}>{session.guests}</p>
              </div>
              <div>
                <span className="text-sm uppercase" style={{ color: '#6b7280' }}>Price/Person</span>
                <p className="font-semibold" style={{ color: '#be123c' }}>₹{session.ratePerPerson}</p>
              </div>
            </div>
          </div>
        );

        // Group items by category
        const grouped: Record<string, SelectedItem[]> = {};
        session.items.forEach((item) => {
          if (!grouped[item.categoryName]) grouped[item.categoryName] = [];
          grouped[item.categoryName].push(item);
        });

        if (!isOverflow) {
          // Normal session — keep everything together, prevent page breaks inside
          return (
            <div key={idx} className="quotation-session-block px-8 py-5 border-b" style={{ borderColor: '#f3f4f6' }}>
              {renderSessionHeader(false)}
              {session.items.length > 0 && (
                <div className="ml-2">
                  {Object.entries(grouped).map(([category, items]) => (
                    <div key={category} className="mb-3">
                      <h4 className="text-base font-bold uppercase tracking-wider mb-1.5" style={{ color: '#e11d48' }}>{category}</h4>
                      <div className="grid grid-cols-2 gap-x-8 gap-y-1">
                        {items.map((item, i) => (
                          <div key={item.foodItemId + '-' + i} className="flex items-start gap-2 text-lg">
                            <span className="text-base mt-0.5" style={{ color: '#9ca3af' }}>{i + 1}.</span>
                            <span style={{ color: '#1f2937' }}>{item.gujaratiName}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        }

        // Overflow session — split into chunks across pages with (Continued) headers
        // Flatten all items with their category + original numbering per category
        const flatItems: { item: SelectedItem; category: string; indexInCategory: number }[] = [];
        Object.entries(grouped).forEach(([category, items]) => {
          items.forEach((item, i) => {
            flatItems.push({ item, category, indexInCategory: i + 1 });
          });
        });

        // Split flat items into chunks
        const chunks: typeof flatItems[] = [];
        for (let i = 0; i < flatItems.length; i += ITEMS_PER_CHUNK) {
          chunks.push(flatItems.slice(i, i + ITEMS_PER_CHUNK));
        }

        return (
          <div key={idx} className="quotation-session-block session-overflow border-b" style={{ borderColor: '#f3f4f6' }}>
            {chunks.map((chunk, chunkIdx) => {
              // Group chunk items by category for display
              const chunkGrouped: Record<string, { item: SelectedItem; indexInCategory: number }[]> = {};
              chunk.forEach((entry) => {
                if (!chunkGrouped[entry.category]) chunkGrouped[entry.category] = [];
                chunkGrouped[entry.category].push(entry);
              });

              return (
                <div key={chunkIdx} className="quotation-session-chunk px-8 py-5">
                  {renderSessionHeader(chunkIdx > 0)}
                  <div className="ml-2">
                    {Object.entries(chunkGrouped).map(([category, entries]) => (
                      <div key={category} className="mb-3">
                        <h4 className="text-base font-bold uppercase tracking-wider mb-1.5" style={{ color: '#e11d48' }}>{category}</h4>
                        <div className="grid grid-cols-2 gap-x-8 gap-y-1">
                          {entries.map((entry) => (
                            <div key={entry.item.foodItemId + '-' + entry.indexInCategory} className="flex items-start gap-2 text-lg">
                              <span className="text-base mt-0.5" style={{ color: '#9ca3af' }}>{entry.indexInCategory}.</span>
                              <span style={{ color: '#1f2937' }}>{entry.item.gujaratiName}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}
 
      {/* Decoration Items Table (Always shown regardless of showPricingTotal toggle) */}
      {parsedDecorationItems.length > 0 && (
        <div className="quotation-decoration-section px-8 py-4 border-b" style={{ borderColor: '#f3f4f6' }}>
          <h3 className="text-base font-bold uppercase tracking-wider mb-3" style={{ color: '#1f2937' }}>Decoration / Arrangement</h3>
          <table className="quotation-decoration-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '15px' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #e5e7eb' }}>
                <th style={{ textAlign: 'left', padding: '6px 8px', color: '#6b7280', fontWeight: 600, fontSize: '13px', textTransform: 'uppercase' }}>Item</th>
                <th style={{ textAlign: 'center', padding: '6px 8px', color: '#6b7280', fontWeight: 600, fontSize: '13px', textTransform: 'uppercase', width: '60px' }}>Qty</th>
                <th style={{ textAlign: 'right', padding: '6px 8px', color: '#6b7280', fontWeight: 600, fontSize: '13px', textTransform: 'uppercase', width: '80px' }}>Price</th>
                <th style={{ textAlign: 'right', padding: '6px 8px', color: '#6b7280', fontWeight: 600, fontSize: '13px', textTransform: 'uppercase', width: '100px' }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {parsedDecorationItems.map((item, i) => (
                <tr key={i} style={{ borderBottom: '1px solid #f3f4f6' }}>
                  <td style={{ padding: '6px 8px', color: '#374151' }}>{item.name || '-'}</td>
                  <td style={{ padding: '6px 8px', color: '#374151', textAlign: 'center' }}>{item.quantity}</td>
                  <td style={{ padding: '6px 8px', color: '#374151', textAlign: 'right' }}>₹{item.price.toLocaleString('en-IN')}</td>
                  <td style={{ padding: '6px 8px', color: '#111827', textAlign: 'right', fontWeight: 600 }}>₹{(item.quantity * item.price).toLocaleString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ borderTop: '2px solid #e5e7eb' }}>
                <td colSpan={3} style={{ padding: '8px 8px', textAlign: 'right', fontWeight: 700, color: '#1f2937' }}>Decoration Total</td>
                <td style={{ padding: '8px 8px', textAlign: 'right', fontWeight: 700, color: '#be123c', fontSize: '17px' }}>₹{decorationCharge.toLocaleString('en-IN')}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
 
      {/* Additional Charges */}
      {((decorationCharge > 0 && parsedDecorationItems.length === 0) || (quotationType !== "Decoration Only" && liveCounterCharge > 0) || otherCharges > 0) && (
        <div className="quotation-charges px-8 py-4 border-b" style={{ borderColor: '#f3f4f6' }}>
          <h3 className="text-base font-bold uppercase tracking-wider mb-3" style={{ color: '#1f2937' }}>Additional Charges</h3>
          <div className="space-y-1.5 text-base">
            {decorationCharge > 0 && parsedDecorationItems.length === 0 && (
              <div className="flex justify-between">
                <span style={{ color: '#4b5563' }}>Decoration Charge</span>
                <span className="font-medium">₹{decorationCharge.toLocaleString("en-IN")}</span>
              </div>
            )}
            {quotationType !== "Decoration Only" && liveCounterCharge > 0 && (
              <div className="flex justify-between">
                <span style={{ color: '#4b5563' }}>Live Counter Charge</span>
                <span className="font-medium">₹{liveCounterCharge.toLocaleString("en-IN")}</span>
              </div>
            )}
            {otherCharges > 0 && (
              <div className="flex justify-between">
                <span style={{ color: '#4b5563' }}>{otherChargesNote || "Other Charges"}</span>
                <span className="font-medium">₹{otherCharges.toLocaleString("en-IN")}</span>
              </div>
            )}
          </div>
        </div>
      )}
 
      {/* Total (Dishes/Sessions Grand Total) */}
      {showPricingTotal && (
        <div className="quotation-total px-8 py-4 border-b" style={{ backgroundColor: 'rgba(255, 241, 242, 0.5)', borderColor: '#f3f4f6' }}>
          <div className="flex justify-between items-center">
            <span className="text-base font-bold uppercase tracking-wider" style={{ color: '#1f2937' }}>Grand Total</span>
            <span className="text-2xl font-bold" style={{ color: '#be123c' }}>₹{totalAmount.toLocaleString("en-IN")}</span>
          </div>
        </div>
      )}

      {/* Extra Notes */}
      {extraNotes && (
        <div className="quotation-notes px-8 py-4 border-b" style={{ borderColor: '#f3f4f6' }}>
          <h3 className="text-base font-bold uppercase tracking-wider mb-2" style={{ color: '#1f2937' }}>Notes</h3>
          <p className="text-base whitespace-pre-wrap" style={{ color: '#4b5563' }}>{extraNotes}</p>
        </div>
      )}

      {/* Terms */}
      {terms && (
        <div className="quotation-terms px-8 py-4 border-b" style={{ borderColor: '#f3f4f6' }}>
          <h3 className="text-base font-bold uppercase tracking-wider mb-2" style={{ color: '#1f2937' }}>Terms & Conditions</h3>
          <p className="text-sm whitespace-pre-wrap leading-relaxed" style={{ color: '#6b7280' }}>{terms}</p>
        </div>
      )}

      {/* Footer */}
      {companySettings.footerText && (
        <div className="quotation-footer px-8 py-4 text-center border-t" style={{ backgroundColor: '#f9fafb', borderColor: '#e5e7eb' }}>
          <p className="text-sm" style={{ color: '#6b7280' }}>{companySettings.footerText}</p>
        </div>
      )}
    </div>
  );
}
