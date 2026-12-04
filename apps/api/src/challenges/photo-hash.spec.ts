import sharp from 'sharp';
import { hammingDistance, isDuplicate } from './challenge-rules';
import { imageHash } from './photo-hash';

// Imagens geradas aqui mesmo (SVG), para o teste não depender de arquivos.
async function cena(formas: string, largura = 800, altura = 600) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${largura}" height="${altura}" viewBox="0 0 800 600">
    <defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#0b1730"/><stop offset="1" stop-color="#c99a3f"/></linearGradient></defs>
    <rect width="800" height="600" fill="url(#g)"/>${formas}</svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 90 }).toBuffer();
}

const MESA =
  '<circle cx="250" cy="350" r="120" fill="#f6f8fb"/><rect x="480" y="120" width="200" height="300" fill="#2a3b5c"/>';
const PISTA =
  '<rect x="80" y="60" width="160" height="480" fill="#f6f8fb"/><circle cx="600" cy="420" r="90" fill="#101010"/>';

describe('imageHash', () => {
  it('a mesma foto recomprimida e reduzida continua sendo a mesma', async () => {
    const original = await cena(MESA);
    const reenviada = await sharp(original)
      .resize(400)
      .jpeg({ quality: 45 })
      .toBuffer();
    const a = await imageHash(original);
    const b = await imageHash(reenviada);
    expect(a).toMatch(/^[0-9a-f]{16}$/);
    expect(isDuplicate(b!, [a!])).toBe(true);
  });

  it('fotos diferentes não são confundidas', async () => {
    const a = await imageHash(await cena(MESA));
    const b = await imageHash(await cena(PISTA));
    expect(hammingDistance(a!, b!)).toBeGreaterThan(5);
  });

  it('arquivo que não abre devolve null em vez de travar o envio', async () => {
    expect(await imageHash(Buffer.from('não é imagem'))).toBeNull();
  });
});
