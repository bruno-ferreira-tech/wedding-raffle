import type { Metadata } from 'next';

// A página de entrar é client component e não pode exportar metadata; o título vem daqui.
export const metadata: Metadata = { title: 'Entrar', robots: { index: false, follow: false } };

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
