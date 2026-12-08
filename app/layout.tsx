import type { Metadata } from "next";
import "./globals.css";
import { AppProviders } from "../src/components/providers/AppProviders";

export const metadata: Metadata = {
  title: "MentorHub | Learn. Build. Grow.",
  description:
    "A one-on-one mentorship platform with live coding, collaboration and video sessions.",
};

const themeInitScript = `
(function() {
  try {
    var saved = window.localStorage.getItem("mentorhub_theme_preference");
    var mode = (saved === "light" || saved === "dark") ? saved : "dark";
    document.documentElement.dataset.theme = mode;
  } catch (e) {
    document.documentElement.dataset.theme = "dark";
  }
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="bg-background text-foreground antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
