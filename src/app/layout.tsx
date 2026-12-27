import React from "react";
import type { Metadata } from "next";
import localFont from "next/font/local";

import { ServiceWorker } from "./ServiceWorker";

import "./index.scss";

export const metadata: Metadata = {
  title: "Memory Cards Game",
  description: "Match the cards",
  applicationName: "Memory Cards Game",
  /* cover draws under notches, the insets are handled in index.scss.
     No maximum-scale: pinch zoom has to keep working */
  viewport: "width=device-width, initial-scale=1, viewport-fit=cover",
  themeColor: "#050505",
  colorScheme: "dark",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: { url: "/icons/apple-touch-icon.png", sizes: "180x180" },
  },
  appleWebApp: { capable: true, title: "Memory", statusBarStyle: "black" },
  formatDetection: { telephone: false },
};

const mainFont = localFont({
  src: "../../public/fonts/Chopsic.otf",
  display: "swap",
  variable: "--main-font",
});

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${mainFont.className} ${mainFont.variable}`}>
      <body>
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
