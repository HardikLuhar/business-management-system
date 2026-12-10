import { GujaratiTyping } from "@/components/GujaratiTyping";
import type { Metadata } from "next";
import "./globals.css";
import { Sidebar } from "@/components/Sidebar";
import { ToastProvider } from "@/components/Toast";
import { GujaratiTypingProvider } from "@/components/GujaratiTypingContext";

export const metadata: Metadata = {
  title: "Business Management System",
  description: "Complete Business Management System — Quotations, Bills, Menu Management, and more.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased" suppressHydrationWarning>
        <ToastProvider>
          <GujaratiTypingProvider>
            <div className="flex h-screen overflow-hidden">
              <Sidebar />
              <main className="flex-1 overflow-y-auto">
                {children}
              </main>
            </div>
          </GujaratiTypingProvider>
          <GujaratiTyping />
        </ToastProvider>
      </body>
    </html>
  );
}
