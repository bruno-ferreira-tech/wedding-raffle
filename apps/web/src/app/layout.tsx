import type { Metadata } from "next";
import { Bodoni_Moda, Hanken_Grotesk } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import "@/styles/globals.css";
import "@/styles/design-system.css";

// Didone dos convites impressos nos títulos; grotesca limpa no texto. Ver DIRECAO.md.
const bodoni = Bodoni_Moda({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-display",
  display: "swap",
});

const hanken = Hanken_Grotesk({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Corta-Gravata · a gravata do noivo no PIX",
  description:
    "Cada pedaço da gravata do noivo vira um número no sorteio. Os convidados pagam no PIX, acompanham no telão e o dinheiro vai para a conta dos noivos.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={cn(bodoni.variable, hanken.variable)}>
      <body className="min-h-dvh font-sans antialiased bg-background text-foreground selection:bg-primary selection:text-primary-foreground">
        {children}
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
