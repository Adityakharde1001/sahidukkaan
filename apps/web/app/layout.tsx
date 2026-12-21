import type { Metadata, Viewport } from "next";
import "./globals.css";
import AppShell from "@/components/AppShell";

export const metadata: Metadata = {
  title: "SahiDukkaan — Find, Shop, Eat, Book & More",
  description:
    "Your local business network for fashion, food, services, daily needs, healthcare, home & B2B wholesale discovery.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/brand/sahidukkaan-symbol.png",
    apple: "/brand/sahidukkaan-symbol.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#193B29",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}