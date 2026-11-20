import type { Metadata, Viewport } from "next";
import { Hind_Madurai, Inter, Instrument_Serif } from "next/font/google";
import "./globals.css";

const hind = Hind_Madurai({ variable: "--font-hind", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const instrument = Instrument_Serif({
  variable: "--font-instrument",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://ai-storefront-generator.vercel.app"),
  title: { default: "AI Storefront Generator", template: "%s" },
  description: "Turn your Instagram handle or a one-line description into a ready-to-share creator store in about a minute.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0a14c8",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${hind.variable} ${inter.variable} ${instrument.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
