import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "VeilForge AI | Private Portfolio Intelligence",
  description: "Privacy-first portfolio intelligence with encrypted collaboration, private risk insights, cross-chain balance reads and Midnight Compact research.",
  icons: { icon: "/veilforge-icon.png" },
  openGraph: { images: ["/veilforge-logo.png"] }
};
export default function RootLayout({ children }: Readonly<{children: React.ReactNode}>) {
  return <html lang="en"><body>{children}</body></html>;
}
