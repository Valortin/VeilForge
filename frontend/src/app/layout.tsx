import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "IndexForge AI | Build smarter crypto indexes",
  description: "Explainable crypto index construction, historical simulation, risk and rebalance research backed by your data or SoSoValue."
};
export default function RootLayout({ children }: Readonly<{children: React.ReactNode}>) {
  return <html lang="en"><body>{children}</body></html>;
}
