import "./globals.css";
import type { ReactNode } from "react";

export const metadata = {
  title: "Exam Anti-Cheat",
  description: "Online test with anti-cheat enforcement",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
