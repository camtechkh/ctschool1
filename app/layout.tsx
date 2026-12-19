import "@fontsource/kantumruy-pro/khmer-400.css";
import "@fontsource/kantumruy-pro/khmer-500.css";
import "@fontsource/kantumruy-pro/khmer-600.css";
import "@fontsource/kantumruy-pro/latin-400.css";
import "@fontsource/kantumruy-pro/latin-500.css";
import "@fontsource/kantumruy-pro/latin-600.css";
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ប្រព័ន្ធគ្រប់គ្រងសាលា | School Management System",
  description: "School Management System by Camtech",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="km">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
