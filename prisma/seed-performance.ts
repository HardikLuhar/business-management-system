/**
 * Performance Seed Script for Toran Caterers
 * ============================================
 * Inserts:
 *   - 1000 Quotations (50/month × 20 months)
 *   - 1000 Bills       (50/month × 20 months)
 *   - 1000 CashBook entries (50/month × 20 months)
 *
 * Date range: Jan 2025 → Aug 2026 (20 months)
 *
 * Run: npx tsx prisma/seed-performance.ts
 */

import { PrismaClient } from '@prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import path from 'path';

const dbPath = path.join(process.cwd(), 'dev.db');
const adapter = new PrismaBetterSqlite3({ url: `file:${dbPath}` });
const prisma = new PrismaClient({ adapter });

// ── Helpers ──────────────────────────────────────────────────────────

function rand(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randFloat(min: number, max: number, decimals = 2): number {
  return parseFloat((Math.random() * (max - min) + min).toFixed(decimals));
}

function pick<T>(arr: readonly T[]): T {
  return arr[rand(0, arr.length - 1)];
}

function padDate(d: number): string {
  return d.toString().padStart(2, '0');
}

function randomDateInMonth(year: number, month: number): string {
  const daysInMonth = new Date(year, month, 0).getDate();
  const day = rand(1, daysInMonth);
  return `${year}-${padDate(month)}-${padDate(day)}`;
}

// Generate 20 months: Jan 2025 → Aug 2026
function generateMonths(): { year: number; month: number }[] {
  const months: { year: number; month: number }[] = [];
  // Jan 2025 to Dec 2025 = 12 months
  for (let m = 1; m <= 12; m++) months.push({ year: 2025, month: m });
  // Jan 2026 to Aug 2026 = 8 months
  for (let m = 1; m <= 8; m++) months.push({ year: 2026, month: m });
  return months;
}

// ── Realistic Indian Catering Data ──────────────────────────────────

const clientNames = [
  'રાજેશ પટેલ', 'સુરેશ શાહ', 'મહેશ જોશી', 'દિનેશ મહેતા', 'રમેશ ભટ્ટ',
  'વિજય ત્રિવેદી', 'અજય દેસાઈ', 'સંજય ગાંધી', 'કમલેશ રાવલ', 'ભરત નાયક',
  'પ્રકાશ સોની', 'હર્ષદ પંડ્યા', 'કિરણ ચૌધરી', 'અનિલ વ્યાસ', 'નિખિલ ઠક્કર',
  'જયેશ પરમાર', 'કાર્તિક શર્મા', 'ગૌરવ મિસ્ત્રી', 'પરેશ દવે', 'હિતેશ રાજપૂત',
  'આશિષ લુણાગરિયા', 'ધર્મેશ કાપડિયા', 'રાકેશ ગજ્જર', 'વિનોદ ઠાકોર', 'જીતેન્દ્ર બારિયા',
  'મનીષ બોરીચા', 'કિશોર પાંડે', 'આનંદ કડેલા', 'યોગેશ વાઘેલા', 'દીપક છાયા',
  'નરેશ સુથાર', 'ભાવિક ખત્રી', 'રોહિત ખાંટ', 'મિલન ગોહિલ', 'ચેતન માળી',
  'સમીર વેકરિયા', 'તુષાર ભાવસાર', 'પ્રવીણ ચાવડા', 'ઉદય ઝાલા', 'મોહિત ગઢવી',
];

const venues = [
  'શ્રી કૃષ્ણ હોલ', 'રાજ બેન્ક્વેટ', 'ગોલ્ડન પેલેસ', 'સિટી સ્ટાર હોલ',
  'શાંતિ ફાર્મ', 'ગ્રીન ગાર્ડન', 'રોયલ પાર્ટી પ્લોટ', 'આનંદ રિસોર્ટ',
  'લક્ષ્મી ગાર્ડન', 'પંચવટી હોલ', 'સૂર્યકુંજ ફાર્મ', 'વૃંદાવન બેન્ક્વેટ',
  'સ્વામિનારાયણ હોલ', 'જલારામ પાર્ટી પ્લોટ', 'માણેક ચોક ગ્રાઉન્ડ',
  'દીવ્યા બેન્ક્વેટ', 'રાધા કૃષ્ણ ફાર્મ', 'ભવ્ય ક્લાસ હોલ',
  'નવરંગ પાર્ટી પ્લોટ', 'નાગરવેલ રિસોર્ટ',
];

const eventTypes = [
  'Wedding', 'Reception', 'Engagement', 'Birthday Party', 'Anniversary',
  'Corporate Event', 'Baby Shower', 'Housewarming', 'Ganesh Chaturthi',
  'Diwali Party', 'Navratri Garba', 'Thread Ceremony', 'Satyanarayan Katha',
  'Naming Ceremony', 'Retirement Party', 'Farewell Party', 'Kitty Party',
  'New Year Celebration', 'Festival Gathering', 'Office Party',
];

const sessionTimes = ['Morning', 'Lunch', 'Evening', 'Dinner', 'Hi-Tea'];

const quotationTypes = [
  'Catering + Decoration', 'Catering Only', 'Decoration Only',
  'Catering + Live Counter', 'Full Service',
];

const quotationStatuses = ['Draft', 'Sent', 'Accepted', 'Rejected'];

const menuItems = [
  'દાળ ફ્રાય', 'પનીર બટર મસાલા', 'શાહી પનીર', 'દાળ તડકા',
  'જીરા રાઈસ', 'પુલાવ', 'રોટલી', 'નાન', 'પરાઠા', 'પૂરી',
  'ગુલાબ જાંબુ', 'રસ ગુલ્લા', 'ખીર', 'આઈસ ક્રીમ',
  'પાપડ', 'અથાણું', 'સલાડ', 'રાયતું', 'છાશ',
  'મિક્સ વેજ', 'ભીંડી મસાલા', 'આલુ ગોબી', 'ચના મસાલા',
  'મસાલા ડોસા', 'ઇડલી સાંભાર', 'ઢોકળા', 'ખાંડવી',
  'પાણી પૂરી', 'દહીં પૂરી', 'સેવ પૂરી', 'ભેળ',
];

const billItemDescriptions = [
  'Catering Service - Lunch', 'Catering Service - Dinner', 'Catering Service - Hi-Tea',
  'Decoration Charges', 'Live Counter Setup', 'Flower Arrangement',
  'Tent & Pandal Setup', 'Sound System', 'Lighting Setup', 'Stage Decoration',
  'Crockery & Cutlery Rental', 'Service Staff Charges', 'Transport Charges',
  'Generator Backup', 'Water & Ice Supply', 'Sweet Counter',
  'Chaat Counter', 'South Indian Counter', 'Chinese Counter',
  'Juice & Mocktail Counter', 'Welcome Drink Service',
  'VIP Guest Service', 'Cooking Gas Charges', 'Raw Material Cost',
];

const cashbookDescriptions = {
  Income: [
    'Advance Payment - Wedding Order', 'Final Payment - Reception',
    'Catering Service - Corporate Event', 'Decoration Order Payment',
    'Live Counter Service Payment', 'Hi-Tea Service Payment',
    'Party Catering Payment', 'Festival Catering Payment',
    'Birthday Party Payment', 'Engagement Function Payment',
    'Baby Shower Catering Payment', 'Anniversary Party Payment',
    'Quotation Advance Received', 'Balance Payment Received',
    'Office Party Payment', 'Ganpati Festival Payment',
    'Diwali Function Payment', 'Navratri Catering Payment',
    'New Year Party Payment', 'GST Refund Received',
  ],
  Expense: [
    'Raw Material Purchase - Vegetables', 'Raw Material Purchase - Groceries',
    'Staff Salary Payment', 'Fuel & Gas Charges', 'Vehicle Maintenance',
    'Kitchen Equipment Purchase', 'Crockery Purchase', 'Tent Rental',
    'Decoration Material Purchase', 'Flower Purchase',
    'Electricity Bill', 'Water Bill', 'Phone Bill', 'Internet Bill',
    'Office Rent', 'Warehouse Rent', 'Insurance Premium',
    'Equipment Repair', 'Cleaning Supplies', 'Uniform Purchase',
    'Marketing & Advertising', 'Printing - Menu Cards & Brochures',
    'Transportation - Material', 'Ice & Cold Storage',
    'Sweet & Dessert Material', 'Spices & Masala Purchase',
    'Oil & Ghee Purchase', 'Dairy Products Purchase',
    'Packaging Material', 'Miscellaneous Expenses',
  ],
};

const paymentMethods = ['Cash', 'UPI', 'Bank', 'Cheque'] as const;

const addresses = [
  'A-12, Satellite, Ahmedabad', 'B-45, Vastrapur, Ahmedabad',
  'C-78, Navrangpura, Ahmedabad', 'D-23, Maninagar, Ahmedabad',
  'E-56, Bopal, Ahmedabad', 'F-89, Gota, Ahmedabad',
  'G-34, Thaltej, Ahmedabad', 'H-67, Paldi, Ahmedabad',
  'K-12, Chandkheda, Ahmedabad', 'L-45, Nikol, Ahmedabad',
  'M-78, Naroda, Ahmedabad', 'N-23, Vastral, Ahmedabad',
  'P-56, SG Highway, Ahmedabad', 'Q-89, Science City, Ahmedabad',
  'R-34, Bodakdev, Ahmedabad', 'S-67, Prahlad Nagar, Ahmedabad',
  'T-12, Motera, Ahmedabad', 'U-45, Sabarmati, Ahmedabad',
  'V-78, Ellis Bridge, Ahmedabad', 'W-23, Shahibaug, Ahmedabad',
];

function numberToWords(n: number): string {
  if (n === 0) return 'Zero';
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  
  const num = Math.floor(n);
  if (num < 20) return ones[num];
  if (num < 100) return tens[Math.floor(num / 10)] + (num % 10 ? ' ' + ones[num % 10] : '');
  if (num < 1000) return ones[Math.floor(num / 100)] + ' Hundred' + (num % 100 ? ' and ' + numberToWords(num % 100) : '');
  if (num < 100000) return numberToWords(Math.floor(num / 1000)) + ' Thousand' + (num % 1000 ? ' ' + numberToWords(num % 1000) : '');
  if (num < 10000000) return numberToWords(Math.floor(num / 100000)) + ' Lakh' + (num % 100000 ? ' ' + numberToWords(num % 100000) : '');
  return numberToWords(Math.floor(num / 10000000)) + ' Crore' + (num % 10000000 ? ' ' + numberToWords(num % 10000000) : '');
}

// ── Main Seed Logic ─────────────────────────────────────────────────

async function main() {
  const startTime = Date.now();
  const months = generateMonths();
  console.log(`\n🚀 Performance Seed Script — Toran Caterers`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  console.log(`📅 Date range: Jan 2025 → Aug 2026 (${months.length} months)`);
  console.log(`📦 Target: 1000 Quotations | 1000 Bills | 1000 Cash Book Entries`);
  console.log(`📊 Distribution: 50 per month for each\n`);

  // ─── Step 1: Seed Clients ─────────────────────────────────────────
  console.log('👥 Creating clients...');
  const existingClients = await prisma.client.findMany();
  let clientIds: number[] = existingClients.map(c => c.id);

  if (clientIds.length < 40) {
    const newClients = [];
    for (const name of clientNames) {
      const exists = existingClients.find(c => c.name === name);
      if (!exists) {
        newClients.push({
          name,
          contact: `${rand(70000, 99999)}${rand(10000, 99999)}`,
          address: pick(addresses),
        });
      }
    }
    if (newClients.length > 0) {
      await prisma.client.createMany({ data: newClients });
    }
    const allClients = await prisma.client.findMany();
    clientIds = allClients.map(c => c.id);
  }
  console.log(`   ✅ ${clientIds.length} clients available`);

  // ─── Step 2: Get existing food items for quotation sessions ───────
  const foodItems = await prisma.foodItem.findMany({ select: { id: true } });
  const foodItemIds = foodItems.map(f => f.id);
  console.log(`🍽️  ${foodItemIds.length} food items available for quotation menus`);

  // ─── Step 3: Find existing max numbers to avoid conflicts ────────
  const lastQuotation = await prisma.quotation.findFirst({
    orderBy: { id: 'desc' },
    select: { quotationNumber: true },
  });
  const lastBill = await prisma.bill.findFirst({
    orderBy: { id: 'desc' },
    select: { billNumber: true },
  });

  let qCounter = 1;
  if (lastQuotation) {
    const match = lastQuotation.quotationNumber.match(/(\d+)$/);
    if (match) qCounter = parseInt(match[1]) + 1;
  }

  let bCounter = 1;
  if (lastBill) {
    const match = lastBill.billNumber.match(/(\d+)$/);
    if (match) bCounter = parseInt(match[1]) + 1;
  }

  // ─── Step 4: Seed Quotations ──────────────────────────────────────
  console.log('\n📋 Seeding 1000 Quotations...');
  let quotationCount = 0;

  for (const { year, month } of months) {
    const monthLabel = `${year}-${padDate(month)}`;
    process.stdout.write(`   📅 ${monthLabel}: `);

    for (let i = 0; i < 50; i++) {
      const date = randomDateInMonth(year, month);
      const dateStr = date.replace(/-/g, '');
      const qNum = `TC-${dateStr}-${String(qCounter).padStart(3, '0')}`;
      qCounter++;

      const clientId = pick(clientIds);
      const numDays = rand(1, 3);
      const status = pick(quotationStatuses);
      const hasDecoration = Math.random() > 0.5;
      const hasLiveCounter = Math.random() > 0.3;

      // Create the quotation
      const quotation = await prisma.quotation.create({
        data: {
          quotationNumber: qNum,
          quotationType: pick(quotationTypes),
          clientId,
          venue: pick(venues),
          eventAddress: pick(addresses),
          eventType: pick(eventTypes),
          notes: `Quotation for ${pick(eventTypes)} event`,
          decorationCharge: hasDecoration ? randFloat(5000, 50000) : 0,
          decorationItems: hasDecoration ? JSON.stringify([
            { name: 'Flower Decoration', price: randFloat(5000, 15000) },
            { name: 'Stage Setup', price: randFloat(3000, 10000) },
          ]) : '[]',
          liveCounterCharge: hasLiveCounter ? randFloat(3000, 20000) : 0,
          otherCharges: Math.random() > 0.5 ? randFloat(1000, 10000) : 0,
          otherChargesNote: Math.random() > 0.5 ? 'Transport & Setup' : '',
          extraNotes: '',
          terms: 'Standard terms and conditions apply.',
          showPricingTotal: true,
          status,
          days: {
            create: Array.from({ length: numDays }, (_, dayIdx) => {
              // Each day's date offset by dayIdx
              const dayDate = new Date(year, month - 1, rand(1, 28) + dayIdx);
              const dy = dayDate.getFullYear();
              const dm = dayDate.getMonth() + 1;
              const dd = dayDate.getDate();
              const numSessions = rand(1, 3);
              return {
                date: `${dy}-${padDate(dm)}-${padDate(Math.min(dd, 28))}`,
                sessions: {
                  create: Array.from({ length: numSessions }, () => ({
                    time: pick(sessionTimes),
                    guests: rand(50, 1000),
                    ratePerPerson: randFloat(200, 1200),
                  })),
                },
              };
            }),
          },
        },
        include: {
          days: {
            include: { sessions: true },
          },
        },
      });

      // Add session items (menu items)
      if (foodItemIds.length > 0) {
        const sessionItemsData: {
          eventSessionId: number;
          foodItemId: number;
          orderIndex: number;
        }[] = [];

        for (const day of quotation.days) {
          for (const session of day.sessions) {
            const itemCount = rand(5, 15);
            const usedIds = new Set<number>();
            for (let idx = 0; idx < itemCount; idx++) {
              let fid = pick(foodItemIds);
              // Avoid duplicates in same session
              let attempts = 0;
              while (usedIds.has(fid) && attempts < 10) {
                fid = pick(foodItemIds);
                attempts++;
              }
              usedIds.add(fid);
              sessionItemsData.push({
                eventSessionId: session.id,
                foodItemId: fid,
                orderIndex: idx,
              });
            }
          }
        }

        if (sessionItemsData.length > 0) {
          await prisma.sessionItem.createMany({ data: sessionItemsData });
        }
      }

      quotationCount++;
    }

    console.log(`✅ 50 done (total: ${quotationCount})`);
  }
  console.log(`   🎉 Total Quotations created: ${quotationCount}`);

  // ─── Step 5: Seed Bills ───────────────────────────────────────────
  console.log('\n🧾 Seeding 1000 Bills...');
  let billCount = 0;

  for (const { year, month } of months) {
    const monthLabel = `${year}-${padDate(month)}`;
    process.stdout.write(`   📅 ${monthLabel}: `);

    const billsData = [];
    for (let i = 0; i < 50; i++) {
      const date = randomDateInMonth(year, month);
      const bNum = `BILL-${String(bCounter).padStart(5, '0')}`;
      bCounter++;

      const numItems = rand(2, 8);
      const items = [];
      let totalAmount = 0;

      for (let idx = 0; idx < numItems; idx++) {
        const qty = rand(1, 500);
        const rate = randFloat(50, 1500);
        const amount = parseFloat((qty * rate).toFixed(2));
        totalAmount += amount;
        items.push({
          description: pick(billItemDescriptions),
          quantity: qty,
          rate,
          amount,
          orderIndex: idx,
        });
      }

      const lessAdvance = Math.random() > 0.3 ? randFloat(5000, totalAmount * 0.6) : 0;
      const balanceAmount = parseFloat((totalAmount - lessAdvance).toFixed(2));
      const gstEnabled = Math.random() > 0.5;
      const gstPercent = gstEnabled ? pick([5, 12, 18]) : 0;
      const gstAmount = gstEnabled ? parseFloat((totalAmount * gstPercent / 100).toFixed(2)) : 0;
      const finalAmount = parseFloat((balanceAmount + gstAmount).toFixed(2));

      billsData.push({
        billNumber: bNum,
        billDate: date,
        customerName: pick(clientNames),
        customerAddress: pick(addresses),
        totalAmount,
        lessAdvance,
        balanceAmount,
        gstEnabled,
        gstPercent,
        gstAmount,
        finalAmount,
        amountInWords: numberToWords(Math.floor(finalAmount)) + ' Rupees Only',
        notes: Math.random() > 0.7 ? `Event: ${pick(eventTypes)}` : '',
        items,
      });
    }

    // Create bills one by one because of nested items
    for (const billData of billsData) {
      const { items, ...billFields } = billData;
      await prisma.bill.create({
        data: {
          ...billFields,
          items: {
            create: items,
          },
        },
      });
      billCount++;
    }

    console.log(`✅ 50 done (total: ${billCount})`);
  }
  console.log(`   🎉 Total Bills created: ${billCount}`);

  // ─── Step 6: Seed Cash Book Entries ───────────────────────────────
  console.log('\n💰 Seeding 1000 Cash Book Entries...');
  let cashBookCount = 0;

  for (const { year, month } of months) {
    const monthLabel = `${year}-${padDate(month)}`;
    process.stdout.write(`   📅 ${monthLabel}: `);

    // Group entries by date to batch per CashBookDay
    const entriesByDate: Record<string, {
      entryType: string;
      description: string;
      paymentMethod: string;
      referenceNumber: string;
      amount: number;
      notes: string;
      attachment: string;
    }[]> = {};

    for (let i = 0; i < 50; i++) {
      const date = randomDateInMonth(year, month);
      const isIncome = Math.random() > 0.4; // 60% income, 40% expense
      const entryType = isIncome ? 'Income' : 'Expense';
      const descriptions = cashbookDescriptions[entryType];
      const amount = isIncome
        ? randFloat(5000, 200000)
        : randFloat(500, 50000);

      const method = pick(paymentMethods);
      let refNum = '';
      if (method === 'UPI') refNum = `UPI${rand(100000000, 999999999)}`;
      else if (method === 'Bank') refNum = `TXN${rand(10000000, 99999999)}`;
      else if (method === 'Cheque') refNum = `CHQ${rand(100000, 999999)}`;

      if (!entriesByDate[date]) entriesByDate[date] = [];
      entriesByDate[date].push({
        entryType,
        description: pick(descriptions),
        paymentMethod: method,
        referenceNumber: refNum,
        amount,
        notes: Math.random() > 0.7 ? `Ref: ${pick(clientNames)}` : '',
        attachment: '',
      });
    }

    // Create or find CashBookDay records and bulk-create entries
    for (const [date, entries] of Object.entries(entriesByDate)) {
      let day = await prisma.cashBookDay.findUnique({ where: { date } });

      if (!day) {
        day = await prisma.cashBookDay.create({ data: { date } });
      }

      await prisma.cashBookEntry.createMany({
        data: entries.map(e => ({
          cashBookDayId: day!.id,
          ...e,
        })),
      });

      // Recalculate day totals
      const allEntries = await prisma.cashBookEntry.findMany({
        where: { cashBookDayId: day.id },
      });

      let totalIncome = 0;
      let totalExpense = 0;
      for (const e of allEntries) {
        if (e.entryType === 'Income') totalIncome += e.amount;
        else totalExpense += e.amount;
      }

      await prisma.cashBookDay.update({
        where: { id: day.id },
        data: {
          totalIncome,
          totalExpense,
          netAmount: totalIncome - totalExpense,
        },
      });

      cashBookCount += entries.length;
    }

    console.log(`✅ 50 done (total: ${cashBookCount})`);
  }
  console.log(`   🎉 Total Cash Book Entries created: ${cashBookCount}`);

  // ─── Summary ──────────────────────────────────────────────────────
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  console.log(`✅ Performance seed completed in ${elapsed}s`);
  console.log(`   📋 Quotations: ${quotationCount}`);
  console.log(`   🧾 Bills:      ${billCount}`);
  console.log(`   💰 Cash Book:  ${cashBookCount}`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);

  // ── Final counts from DB ──────────────────────────────────────────
  const totalQ = await prisma.quotation.count();
  const totalB = await prisma.bill.count();
  const totalCB = await prisma.cashBookEntry.count();
  console.log(`📊 Database totals after seeding:`);
  console.log(`   Quotations:        ${totalQ}`);
  console.log(`   Bills:             ${totalB}`);
  console.log(`   Cash Book Entries: ${totalCB}\n`);
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
