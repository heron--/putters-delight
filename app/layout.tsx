import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Putter's Delight",
  description: "Score tracking for disc golf putting league.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
