import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GrowEasy CSV Importer",
  description: "AI-powered CRM lead CSV importer for GrowEasy",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-[#F6F7F5] text-[#12211B] dark:bg-[#0B1210] dark:text-[#E7ECE9] font-sans antialiased transition-colors">
        {children}
      </body>
    </html>
  );
}
