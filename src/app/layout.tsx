import React from "react";
import type { Metadata } from "next";
import localFont from "next/font/local";

import { THEMES } from "../game/config";
import { PREFERENCES_KEY } from "../game/preferences";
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
  colorScheme: "dark light",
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

/* applies the saved theme and mode before the first paint, so the page does
   not flash in the default colours */
const themeScript = `try{var p=JSON.parse(localStorage.getItem("${PREFERENCES_KEY}"))||{},d=document.documentElement,m=p.mode;if(${JSON.stringify(
  THEMES
)}.indexOf(p.theme)>-1)d.dataset.theme=p.theme;if(m==="auto")m=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";if(m==="light")d.dataset.mode=m}catch(e){}`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${mainFont.className} ${mainFont.variable}`}
      /* the theme script sets data-theme and data-mode before React takes over */
      suppressHydrationWarning
    >
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
