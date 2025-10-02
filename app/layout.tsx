import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Provider } from "@/components/ui/provider";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { checkEnvHealth } from "@/lib/env-validation";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ArgusCMS - Content Management Platform",
  description: "A production-ready content management platform built with Next.js, Better Auth, and Supabase.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Check environment health on startup
  if (process.env.NODE_ENV !== 'production') {
    const envHealth = checkEnvHealth();
    if (!envHealth.healthy) {
      console.error('Environment validation failed:', envHealth.issues);
    }
  }

  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <ErrorBoundary>
          <Provider>{children}</Provider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
