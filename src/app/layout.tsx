import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BriefReady — Evidence-Based AI Project Brief Builder",
  description:
    "Convert vague client project requests into structured, editable project briefs with verified source evidence.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-slate-50 text-[#0b192c]">
        {children}
      </body>
    </html>
  );
}
