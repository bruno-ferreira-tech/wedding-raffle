import type { MetadataRoute } from 'next';

// Atalho na tela inicial do celular (painel e telão abertos no dia da festa).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Corta-Gravata',
    short_name: 'Corta-Gravata',
    description: 'A gravata do noivo no PIX.',
    lang: 'pt-BR',
    start_url: '/',
    display: 'standalone',
    background_color: '#0B1730',
    theme_color: '#0B1730',
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
      { src: '/apple-icon', sizes: '180x180', type: 'image/png' },
    ],
  };
}
