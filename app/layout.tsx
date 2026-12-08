
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MentorHub | Learn. Build. Grow.",
  description:
    "A one-on-one mentorship platform with live coding, collaboration and video sessions.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
