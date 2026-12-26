import Link from "next/link";
import { CatnessWordmark } from "./ClocheLogo";

export function LandingFooter() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="max-w-6xl mx-auto px-5 sm:px-6 lg:px-8 py-12 sm:py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          {/* Brand Summary */}
          <div className="md:col-span-5 space-y-3.5">
            <a href="#home" className="inline-block">
              <CatnessWordmark size="md" />
            </a>
            <p className="text-sm text-ink-muted leading-6 max-w-sm">
              Offline-first business management software built for Catering and Farmhouse
              operations — quotations, events, billing, cash book, staff, and local
              backups in one calm workspace.
            </p>
          </div>

          {/* Product Links */}
          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold text-ink">Product</h3>
            <ul className="space-y-2 text-sm text-ink-secondary">
              <li>
                <a href="#features" className="hover:text-forest transition-colors">
                  Features
                </a>
              </li>
              <li>
                <a href="#solutions" className="hover:text-forest transition-colors">
                  Solutions
                </a>
              </li>
              <li>
                <a href="#screenshots" className="hover:text-forest transition-colors">
                  Screenshots
                </a>
              </li>
              <li>
                <a href="#download" className="hover:text-forest transition-colors">
                  Download
                </a>
              </li>
            </ul>
          </div>

          {/* Quick Links */}
          <div className="md:col-span-4 space-y-3">
            <h3 className="text-xs font-semibold text-ink">Quick Links</h3>
            <ul className="space-y-2 text-sm text-ink-secondary">
              <li>
                <a href="#about" className="hover:text-forest transition-colors">
                  About CATNESS
                </a>
              </li>
              <li>
                <Link href="/login" className="hover:text-forest transition-colors">
                  Open Application
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-ink-muted">
          <p>© {new Date().getFullYear()} CATNESS. All rights reserved.</p>
          <p>Offline-first Catering &amp; Farmhouse Management Software</p>
        </div>
      </div>
    </footer>
  );
}
