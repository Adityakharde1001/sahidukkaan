import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SahiDukkaan — Discover what's right around you",
  description: "Find trusted local businesses and useful places around you.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
