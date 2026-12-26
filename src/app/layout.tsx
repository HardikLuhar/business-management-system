import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/Toast";
import { AuthProvider } from "@/components/AuthContext";
import { AppConfigProvider } from "@/components/AppConfigContext";
import { UnsavedChangesProvider } from "@/components/UnsavedChangesContext";
import { BusinessProvider } from "@/components/BusinessContext";
import { ShellProvider } from "@/components/ShellContext";
import { ConfirmDialogProvider } from "@/components/ui/ConfirmDialog";
import { AppShellFrame } from "@/components/AppShellFrame";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "CatNess — Business Management System",
  description: "Complete Business Management System — Catering & Farmhouse operations.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="antialiased bg-app text-ink font-sans" suppressHydrationWarning>
        <ToastProvider>
          <ConfirmDialogProvider>
            <AuthProvider>
              <AppConfigProvider>
                <UnsavedChangesProvider>
                  <BusinessProvider>
                    <ShellProvider>
                      <AppShellFrame>{children}</AppShellFrame>
                    </ShellProvider>
                  </BusinessProvider>
                </UnsavedChangesProvider>
              </AppConfigProvider>
            </AuthProvider>
          </ConfirmDialogProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
