"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"
import { InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

// O produto é todo noite (DESIGN.md) e não há ThemeProvider: o toast fica sempre escuro,
// em seda com filete ouro-claro, em vez do marfim do tema claro herdado.
const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="dark"
      className="toaster group"
      // No notebook, logo abaixo da barra do painel (sem cobrir o menu); no celular, colado ao topo
      offset={{ top: 76 }}
      mobileOffset={{ top: 12 }}
      icons={{
        // Sucesso com o losango dourado do convite, como no resto do produto
        success: (
          <span
            aria-hidden="true"
            style={{ display: "block", width: 9, height: 9, margin: "0 3px", background: "var(--cg-ouro)", transform: "rotate(45deg)" }}
          />
        ),
        info: (
          <InfoIcon className="size-4" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4" />
        ),
        error: (
          <OctagonXIcon className="size-4" />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin" />
        ),
      }}
      style={
        {
          "--normal-bg": "#14254d",
          "--normal-text": "#f6f8fb",
          "--normal-border": "rgb(231 205 140 / 0.35)",
          "--success-bg": "#14254d",
          "--success-text": "#f6f8fb",
          "--success-border": "rgb(231 205 140 / 0.35)",
          "--error-bg": "#14254d",
          "--error-text": "#f2a58e",
          "--error-border": "rgb(242 165 142 / 0.4)",
          "--border-radius": "12px",
          fontFamily: "var(--cg-fonte-texto)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
