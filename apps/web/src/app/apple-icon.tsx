import { ImageResponse } from 'next/og';

// Ícone da tela inicial do iPhone: a mesma gravata do icon.svg, sem transparência
// (o iOS pinta o fundo transparente de preto) e com respiro maior nas bordas.
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

const gravata = encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
    '<defs><clipPath id="l"><path d="M25.5 22h13l9.5 26-16 13.5-16-13.5z"/></clipPath></defs>' +
    '<path d="M20 5h24l-5 15h-14z" fill="#E7CD8C"/>' +
    '<path d="M25.5 22h13l9.5 26-16 13.5-16-13.5z" fill="#C99A3F"/>' +
    '<g clip-path="url(#l)" stroke="#0B1730" stroke-width="3.6"><path d="M12 32l40-12"/><path d="M12 47l40-12"/></g>' +
    '</svg>',
);

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0B1730' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`data:image/svg+xml,${gravata}`} width={150} height={150} alt="" />
      </div>
    ),
    size,
  );
}
