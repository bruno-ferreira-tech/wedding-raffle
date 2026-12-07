import type { Metadata, Viewport } from "next";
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

// Cada página passa só o nome curto ("Painel", "Entrar"); o template põe a marca no fim,
// para que as abas abertas se diferenciem logo no começo do título.
const descricao =
  "Cada pedaço da gravata do noivo vira um número no sorteio. Os convidados pagam no PIX, acompanham no telão e o dinheiro vai para a conta dos noivos.";

export const metadata: Metadata = {
  // Endereço público do site, para as prévias (og:image) saírem com URL absoluta.
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: {
    default: "Corta-Gravata · a gravata do noivo no PIX",
    template: "%s · Corta-Gravata",
  },
  description: descricao,
  applicationName: "Corta-Gravata",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Corta-Gravata",
    title: "Corta-Gravata · a gravata do noivo no PIX",
    description: descricao,
  },
  twitter: { card: "summary_large_image" },
  // Evita que o iOS transforme valores e números do telão em links de telefone.
  formatDetection: { telephone: false },
};

// Barra do navegador no celular na cor noite do produto (DESIGN.md).
export const viewport: Viewport = {
  themeColor: "#0B1730",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={cn(bodoni.variable, hanken.variable)}>
      <body className="min-h-dvh font-sans antialiased bg-background text-foreground">
        {children}
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
