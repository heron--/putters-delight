import type { Metadata, Viewport } from "next";
import "@fontsource-variable/anybody/wdth.css";
import "@fontsource-variable/figtree/index.css";
import { KeyboardInset } from "@/components/keyboard-inset";
import { Toast } from "@/components/ui";
import "./globals.css";

const title = "Putter's Delight";
const description = "Score tracking for disc golf putting league.";

export const metadata: Metadata = {
  metadataBase: new URL("https://putters-delight.com"),
  title,
  description,
  alternates: { canonical: "./" },
  openGraph: { type: "website", siteName: title, title, description, url: "./" },
  twitter: { card: "summary_large_image" },
  appleWebApp: { capable: true, title: "Putter's Delight" },
};

export const viewport: Viewport = { themeColor: "#ffcb1f", viewportFit: "cover", interactiveWidget: "resizes-content" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Toast />
        <KeyboardInset />
      </body>
    </html>
  );
}
