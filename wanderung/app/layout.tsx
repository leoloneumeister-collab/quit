import type { Metadata, Viewport } from "next";
import "@fontsource-variable/grenze-gotisch/wght.css";
import "@fontsource/alegreya-sans/400.css";
import "@fontsource/alegreya-sans/700.css";
import "@fontsource/caveat/600.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Weihnachtswanderung rund um Bamberg",
  description: "Fotos, Touren und Tourenpass unserer jährlichen Weihnachtswanderung.",
  robots: { index: false, follow: false },
  openGraph: { title: "Weihnachtswanderung rund um Bamberg", description: "Schau dir die Fotos an und lade deine hoch.", locale: "de_DE" },
};
export const viewport: Viewport = { themeColor: "#b3bfd0", viewportFit: "cover" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body>{children}</body>
    </html>
  );
}
