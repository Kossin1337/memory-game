import React from "react";
import type { Metadata } from "next";
import localFont from "next/font/local";

import "./index.scss";

export const metadata: Metadata = {
  title: "Memory Cards Game",
  description: "Match the cards",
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
      <body>{children}</body>
    </html>
  );
}
