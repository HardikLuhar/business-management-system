import Image from "next/image";
import {
  ArrowRight,
  CalendarCheck2,
  CalendarOff,
  Check,
  DatabaseBackup,
  Download,
  FileText,
  Home,
  Languages,
  Layers,
  LayoutGrid,
  ShieldCheck,
  Sparkles,
  Users,
  UtensilsCrossed,
  Wallet,
  WifiOff,
  Contact,
} from "lucide-react";
import { SiteNavbar } from "@/components/site/SiteNavbar";
import { ScreenshotShowcase } from "@/components/site/ScreenshotShowcase";
import { DownloadSection } from "@/components/site/DownloadSection";
import { LandingFooter } from "@/components/site/LandingFooter";
import { ClocheLogo } from "@/components/site/ClocheLogo";

const BENEFITS = [
  {
    icon: WifiOff,
    title: "Offline First",
    description:
      "Continue managing quotations, events, billing, and daily entries even without an internet connection.",
  },
  {
    icon: LayoutGrid,
    title: "Business Management",
    description:
      "Organize everyday catering and farmhouse operations in one structured, searchable workspace.",
  },
  {
    icon: ShieldCheck,
    title: "Secure & Reliable",
    description:
      "Local SQLite storage with multi-user roles, soft deletes, audit logs, local backups, and Google Drive sync.",
  },
  {
    icon: Sparkles,
    title: "Easy to Use",
    description:
      "Clean, consistent screens designed for quick daily entry in English with built-in Gujarati typing support.",
  },
];

const CATERING_POINTS = [
  "Create and manage catering quotations with print-ready A4 PDF and Word exports",
  "Organize multi-day catering events, sessions, guest counts, and daily capacity warnings",
  "Generate bills, record part payments, and share summaries via WhatsApp",
  "Maintain food items, categories, sub-categories, and reusable menu templates",
  "Track shared customers, employees, attendance, advances, and cash book entries",
];

const FARMHOUSE_POINTS = [
  "Manage farmhouse properties, photos, guest capacity, and daily pricing",
  "Configure facilities with extra charges, availability, and maintenance flags",
  "Block maintenance or personal dates and prevent overlapping bookings automatically",
  "Prepare stay quotations and track check-in/check-out details with events",
  "Keep refundable security deposits separate from rent, bills, and income reports",
];

const FEATURE_GROUPS = [
  {
    icon: FileText,
    title: "Quotations & Billing",
    description:
      "Optional document numbering, item-wise or direct totals, GST support, part payments, print-ready A4 PDFs, Word export, and WhatsApp sharing.",
  },
  {
    icon: Contact,
    title: "Customer Management",
    description:
      "Shared customer directory with phone-normalised matching, conflict prompts, duplicate review, unlinked bill linking, and complete history profiles.",
  },
  {
    icon: CalendarCheck2,
    title: "Event Management",
    description:
      "Unified calendar showing Catering events, Farmhouse bookings, and blocked dates together, with tentative vs confirmed visual distinction.",
  },
  {
    icon: UtensilsCrossed,
    title: "Food & Category Management",
    description:
      "Bilingual Gujarati and English dish catalog organized into ordered categories, sub-categories, and reusable session menu templates.",
  },
  {
    icon: CalendarOff,
    title: "Property & Availability",
    description:
      "Farmhouse photos included in backups, facility pricing and maintenance toggles, date blocking, and API-enforced overlap checks.",
  },
  {
    icon: Wallet,
    title: "Cashbook & Reports",
    description:
      "Business-scoped daily income and expense ledger plus Excel and PDF reports that keep Bill Payments and Cash Book strictly separate.",
  },
  {
    icon: Users,
    title: "Employee Management",
    description:
      "Staff job roles, 4-state attendance tracking (Present, Absent, Half Day, Leave), advances (upad), monthly salary calculation, and Excel exports.",
  },
  {
    icon: DatabaseBackup,
    title: "Backup & Offline Support",
    description:
      "Local SQLite database with one-click ZIP backup and restore covering database and uploaded photos, plus optional Google Drive backup.",
  },
];

export default function LandingPage() {
  return (
    <div id="home" className="min-h-screen bg-app text-ink flex flex-col">
      <SiteNavbar />

      <main className="flex-1">
        {/* B. HERO SECTION */}
        <section className="pt-12 pb-16 sm:pt-20 sm:pb-24 lg:pt-24 lg:pb-28 px-5 sm:px-6 lg:px-8">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Copy */}
            <div className="lg:col-span-5 space-y-6">
              <h1 className="text-3xl sm:text-4xl lg:text-[2.95rem] font-semibold tracking-[-0.03em] leading-[1.1] text-ink text-balance">
                One Platform. Two Businesses. Complete Control.
              </h1>

              <p className="text-base text-ink-secondary leading-relaxed max-w-lg">
                Manage your catering operations and farmhouse business from one
                powerful, easy-to-use, offline-first application.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a href="#download" className="btn-primary !px-5 !py-2.5 text-sm">
                  <Download size={16} />
                  Download for Windows
                </a>
                <a href="#features" className="btn-secondary !px-5 !py-2.5 text-sm">
                  Explore Features
                  <ArrowRight size={15} />
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-ink-muted">
                <span className="inline-flex items-center gap-1.5">
                  <WifiOff size={13} className="text-forest" />
                  Works offline
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Languages size={13} className="text-forest" />
                  English &amp; Gujarati
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <DatabaseBackup size={13} className="text-forest" />
                  Local &amp; Drive backups
                </span>
              </div>
            </div>

            {/* Real Application Dashboard Preview */}
            <div className="lg:col-span-7">
              <div className="rounded-2xl border border-line bg-card shadow-[0_20px_50px_rgba(24,36,30,0.09)] overflow-hidden">
                <div className="h-9 px-3.5 border-b border-line bg-sidebar flex items-center justify-between">
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#d4d9cf]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#d4d9cf]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#d4d9cf]" />
                  </div>
                  <span className="text-[11px] font-medium text-ink-muted">
                    CATNESS — Catering Workspace
                  </span>
                  <span className="w-10" aria-hidden="true" />
                </div>
                <div className="relative aspect-[16/10] bg-app">
                  <Image
                    src="/images/landing/screen-dashboard-catering.png"
                    alt="Actual CATNESS Catering dashboard showing workspace switcher, metrics, pending dues, cash book balance, and module navigation"
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 660px"
                    className="object-cover object-top"
                  />
                </div>
              </div>
              <p className="text-[11px] text-ink-muted mt-2.5 text-center lg:text-right">
                Actual CATNESS dashboard shown with sample demonstration data.
              </p>
            </div>
          </div>
        </section>

        {/* C. KEY BENEFITS */}
        <section className="bg-white border-y border-line py-16 sm:py-20 px-5 sm:px-6 lg:px-8">
          <div className="max-w-6xl mx-auto">
            <div className="max-w-2xl mb-10 sm:mb-12">
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
                Built for dependable everyday operations
              </h2>
              <p className="text-sm sm:text-base text-ink-secondary mt-2 leading-6">
                Everything runs locally on your computer without slowing down when
                connectivity drops.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-line rounded-2xl overflow-hidden bg-white">
              {BENEFITS.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className={`p-6 space-y-3 ${
                      idx > 0 ? "border-t sm:border-t-0 border-line" : ""
                    } ${idx % 2 === 1 ? "sm:border-l sm:border-line" : ""} ${
                      idx >= 2 ? "sm:border-t lg:border-t-0 border-line" : ""
                    } ${idx === 2 ? "lg:border-l lg:border-line" : ""}`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-forest-soft border border-[#cbd8ce] flex items-center justify-center text-forest">
                      <Icon size={18} strokeWidth={1.85} />
                    </div>
                    <h3 className="text-base font-semibold text-ink">{item.title}</h3>
                    <p className="text-sm text-ink-muted leading-6">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* D. TWO BUSINESS SOLUTIONS */}
        <section
          id="solutions"
          className="py-20 sm:py-24 px-5 sm:px-6 lg:px-8 scroll-mt-16"
        >
          <div className="max-w-6xl mx-auto space-y-12">
            <div className="max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
                Two focused workspaces under one roof
              </h2>
              <p className="text-sm sm:text-base text-ink-secondary mt-2 leading-6">
                Run Catering alone, Farmhouse alone, or enable both and switch anytime
                while keeping customers, staff, and calendar connected.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
              {/* Catering Card */}
              <article className="card overflow-hidden flex flex-col">
                <div className="relative aspect-[3/2] bg-subtle border-b border-line">
                  <Image
                    src="/images/landing/catering-photo.jpg"
                    alt="Upscale catering buffet table featuring polished silver serving cloches on cream linen with eucalyptus greenery"
                    fill
                    sizes="(max-width: 1024px) 100vw, 560px"
                    className="object-cover"
                  />
                </div>
                <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between gap-6">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 badge badge-catering">
                        <UtensilsCrossed size={12} />
                        Catering
                      </span>
                    </div>
                    <h3 className="text-xl sm:text-2xl font-semibold tracking-tight text-ink">
                      Catering Management
                    </h3>
                    <ul className="space-y-2.5 text-sm text-ink-secondary">
                      {CATERING_POINTS.map((point) => (
                        <li key={point} className="flex items-start gap-2.5 leading-5">
                          <Check
                            size={16}
                            className="text-forest shrink-0 mt-0.5"
                            strokeWidth={2.2}
                          />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </article>

              {/* Farmhouse Card */}
              <article className="card overflow-hidden flex flex-col">
                <div className="relative aspect-[3/2] bg-subtle border-b border-line">
                  <Image
                    src="/images/landing/farmhouse-photo.jpg"
                    alt="Modern farmhouse villa courtyard with calm pool, limestone patio, green lawn, and shade trees in morning light"
                    fill
                    sizes="(max-width: 1024px) 100vw, 560px"
                    className="object-cover"
                  />
                </div>
                <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between gap-6">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 badge badge-farmhouse">
                        <Home size={12} />
                        Farmhouse
                      </span>
                    </div>
                    <h3 className="text-xl sm:text-2xl font-semibold tracking-tight text-ink">
                      Farmhouse Management
                    </h3>
                    <ul className="space-y-2.5 text-sm text-ink-secondary">
                      {FARMHOUSE_POINTS.map((point) => (
                        <li key={point} className="flex items-start gap-2.5 leading-5">
                          <Check
                            size={16}
                            className="text-farmhouse shrink-0 mt-0.5"
                            strokeWidth={2.2}
                          />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* E. FEATURES SECTION */}
        <section
          id="features"
          className="bg-white border-y border-line py-20 sm:py-24 px-5 sm:px-6 lg:px-8 scroll-mt-16"
        >
          <div className="max-w-6xl mx-auto space-y-12">
            <div className="max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
                Every core workflow, thoughtfully organized
              </h2>
              <p className="text-sm sm:text-base text-ink-secondary mt-2 leading-6">
                Enable only the modules your business uses during setup or anytime in
                Settings — turning a module off never deletes your records.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-10">
              {FEATURE_GROUPS.map((group) => {
                const Icon = group.icon;
                return (
                  <div key={group.title} className="space-y-2.5">
                    <div className="w-9 h-9 rounded-lg bg-sage-soft border border-[#d6dfd5] flex items-center justify-center text-forest">
                      <Icon size={17} strokeWidth={1.85} />
                    </div>
                    <h3 className="text-sm font-semibold text-ink pt-1">
                      {group.title}
                    </h3>
                    <p className="text-sm text-ink-muted leading-6">
                      {group.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* F. APPLICATION SCREENSHOTS */}
        <section
          id="screenshots"
          className="py-20 sm:py-24 px-5 sm:px-6 lg:px-8 scroll-mt-16"
        >
          <div className="max-w-6xl mx-auto space-y-10">
            <div className="max-w-2xl mx-auto text-center">
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
                See CATNESS in action
              </h2>
              <p className="text-sm sm:text-base text-ink-secondary mt-2 leading-6">
                Explore the actual interface across dashboards, quotations, billing,
                calendar scheduling, properties, and financial reports.
              </p>
            </div>

            <ScreenshotShowcase />
          </div>
        </section>

        {/* G. DOWNLOAD SECTION */}
        <div className="bg-white border-y border-line">
          <DownloadSection />
        </div>

        {/* H. ABOUT CATNESS */}
        <section
          id="about"
          className="py-20 sm:py-24 px-5 sm:px-6 lg:px-8 scroll-mt-16"
        >
          <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-3">
              <div className="w-12 h-12 rounded-xl bg-white border border-line flex items-center justify-center mb-4 p-1.5 shadow-[0_1px_3px_rgba(24,36,30,0.06)]">
                <ClocheLogo size={36} />
              </div>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
                About CATNESS
              </h2>
            </div>

            <div className="lg:col-span-7 space-y-6">
              <p className="text-base sm:text-lg text-ink leading-relaxed">
                CATNESS brings catering and farmhouse business operations together in one
                organized platform, helping business owners manage everyday activities
                with greater clarity and control.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-4 border-t border-line">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink">
                    <Layers size={14} className="text-forest" />
                    Dual-business ready
                  </div>
                  <p className="text-xs text-ink-muted leading-5">
                    Separate records and number series for Catering and Farmhouse inside
                    one installation.
                  </p>
                </div>

                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink">
                    <ShieldCheck size={14} className="text-forest" />
                    Data stays yours
                  </div>
                  <p className="text-xs text-ink-muted leading-5">
                    Stored in local SQLite with soft delete protection, audit logs, and
                    ZIP backup restore.
                  </p>
                </div>

                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink">
                    <Languages size={14} className="text-forest" />
                    English &amp; Gujarati
                  </div>
                  <p className="text-xs text-ink-muted leading-5">
                    Built-in optional Gujarati typing across text fields for fast local
                    menu and bill entry.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* I. FOOTER */}
      <LandingFooter />
    </div>
  );
}
