import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "AUTAPLATE", description: "AUTAPLATE užsakymų valdymas", robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#000000", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="lt"><body>{children}</body></html>);
}
