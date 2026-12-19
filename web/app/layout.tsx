import type { ReactNode } from "react";

export const metadata = {
  title: "Brévane AI team",
  description: "AI employees for Brévane Froid & Cuisine (Kaoly Hackathon 2026, synthetic data).",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
