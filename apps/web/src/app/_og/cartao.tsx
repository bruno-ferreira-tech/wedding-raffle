import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';

/*
 * Cartão de prévia (WhatsApp, iMessage, redes): 1200x630, fundo noite, a foto da gravata
 * à direita e o texto à esquerda em Bodoni, como os convites. A Bodoni vem do Google Fonts
 * na hora de gerar; sem rede, cai na fonte padrão e o cartão sai do mesmo jeito.
 */

export const tamanhoCartao = { width: 1200, height: 630 };

const NOITE = '#0B1730';
const OURO = '#C99A3F';
const OURO_CLARO = '#E7CD8C';
const PAPEL = '#E9EEF5';

async function bodoni(peso: number): Promise<ArrayBuffer | null> {
  try {
    const css = await fetch(`https://fonts.googleapis.com/css2?family=Bodoni+Moda:wght@${peso}`, {
      cache: 'force-cache',
    }).then((r) => r.text());
    const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    if (!url) return null;
    return await fetch(url, { cache: 'force-cache' }).then((r) => r.arrayBuffer());
  } catch {
    return null;
  }
}

async function foto(): Promise<string> {
  const arquivo = await readFile(path.join(process.cwd(), 'public/landing/gravata-noivo.jpg'));
  return `data:image/jpeg;base64,${arquivo.toString('base64')}`;
}

type Cartao = {
  /** Linha pequena em caixa alta acima do título. */
  sobretitulo: string;
  titulo: string;
  apoio: string;
};

export async function cartao({ sobretitulo, titulo, apoio }: Cartao) {
  const [fonte, imagem] = await Promise.all([bodoni(500), foto()]);
  const tituloLongo = titulo.length > 22;

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: NOITE }}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 72px' }}>
          <div style={{ fontSize: 22, letterSpacing: 4, color: OURO_CLARO, textTransform: 'uppercase' }}>{sobretitulo}</div>
          <div style={{ width: 96, height: 3, background: OURO, margin: '28px 0' }} />
          <div
            style={{
              fontFamily: fonte ? 'Bodoni' : undefined,
              fontSize: tituloLongo ? 64 : 84,
              lineHeight: 1.05,
              color: PAPEL,
            }}
          >
            {titulo}
          </div>
          <div style={{ marginTop: 32, fontSize: 28, lineHeight: 1.4, color: 'rgba(233, 238, 245, 0.72)' }}>{apoio}</div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imagem} alt="" width={420} height={630} style={{ objectFit: 'cover', objectPosition: '50% 20%' }} />
      </div>
    ),
    {
      ...tamanhoCartao,
      fonts: fonte ? [{ name: 'Bodoni', data: fonte, weight: 500, style: 'normal' }] : undefined,
    },
  );
}
