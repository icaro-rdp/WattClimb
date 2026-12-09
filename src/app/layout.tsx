import type { Metadata } from "next";
import { THEME_INIT_SCRIPT } from "@/lib/theme/ThemeProvider";
import { AppProviders } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "WattClimb — Effort-Based Cycling Climb Discovery",
  description:
    "Match local cycling climbs to your Rider Profile and Target Effort.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
