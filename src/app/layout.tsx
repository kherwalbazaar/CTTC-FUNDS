import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { ActionFeedbackProvider } from "@/components/ActionFeedbackProvider";
import { PwaInstallProvider } from "@/components/PwaInstallPrompt";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "CTTC FUNDS",
  description: "CTTC FUNDS member, transaction, loan, and fund management.",
  applicationName: "CTTC FUNDS",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/cttc-funds-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/cttc-funds-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icons/cttc-funds-192.png",
  },
  appleWebApp: {
    capable: true,
    title: "CTTC FUNDS",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#1e73f0",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} antialiased`}>
      <body className="min-h-screen bg-[#eef5ff]">
        <ActionFeedbackProvider>
          <PwaInstallProvider>{children}</PwaInstallProvider>
        </ActionFeedbackProvider>
      </body>
    </html>
  );
}
