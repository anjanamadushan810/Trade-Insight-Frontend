import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { SocketCoordinator } from "@/components/providers/SocketCoordinator";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Trade Insight — Automated Deriv Trading & Quantitative Analytics",
  description:
    "Institutional-grade automated trading terminal for Deriv: AI Auto Trader, live last-digit radar, multi-market bots, and automated execution engines.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <body className={`${plusJakarta.variable} ${jetbrainsMono.variable} min-h-screen antialiased`}>
        <ThemeProvider>
          <SocketCoordinator />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
