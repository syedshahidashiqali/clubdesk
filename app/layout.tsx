import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Clubdesk — more time for your club",
  description: "A calmer workspace for the people who make amateur sports clubs happen.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
