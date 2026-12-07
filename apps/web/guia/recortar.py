"""Recorta o fundo verde (#00B140) das imagens geradas no Gemini e salva em WebP com alfa.

Uso:
    python -I guia/recortar.py ENTRADA SAIDA SEMENTE_X SEMENTE_Y [LARGURA]

SEMENTE_X e SEMENTE_Y são frações (0 a 1) de um ponto dentro do objeto que deve ficar.
Só o objeto conectado a esse ponto sobrevive: restos de luz, vultos e sujeira no verde
somem. LARGURA (opcional) reduz a imagem final mantendo a proporção.
"""

import sys

import numpy as np
from PIL import Image, ImageFilter

# Quanto o verde domina (g - max(r, b)). O fundo medido fica entre 68 e 87;
# folhagem e tecido ficam abaixo de 35. Entre os dois, transparência parcial.
LIMIAR_OPACO = 35
LIMIAR_TRANSPARENTE = 62
ESCALA_MASCARA = 4  # a busca do objeto conectado roda em 1/4 da resolução


def chave_de_verde(rgb: np.ndarray) -> np.ndarray:
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    dominancia = g - np.maximum(r, b)
    alfa = np.clip(1 - (dominancia - LIMIAR_OPACO) / (LIMIAR_TRANSPARENTE - LIMIAR_OPACO), 0, 1)
    # Sombra sobre o verde é escura demais para a dominância absoluta pegar, mas
    # continua verde na proporção (fundo ~0,56; folhagem e tecido abaixo de 0).
    proporcao = dominancia / (g + 1)
    alfa_proporcao = np.clip(1 - (proporcao - 0.22) / (0.42 - 0.22), 0, 1)
    alfa_proporcao = np.where(g > 24, alfa_proporcao, 1)
    return np.minimum(alfa, alfa_proporcao)


def objeto_conectado(alfa: np.ndarray, semente: tuple[int, int]) -> np.ndarray:
    """Reconstrução geodésica: cresce a partir da semente só por onde há objeto."""
    pequeno = np.asarray(
        Image.fromarray((alfa * 255).astype(np.uint8)).resize(
            (alfa.shape[1] // ESCALA_MASCARA, alfa.shape[0] // ESCALA_MASCARA), Image.BILINEAR
        )
    ) > 128
    sy, sx = semente[1] // ESCALA_MASCARA, semente[0] // ESCALA_MASCARA
    if not pequeno[sy, sx]:
        raise SystemExit(f"A semente ({semente}) não caiu dentro do objeto.")
    regiao = np.zeros_like(pequeno)
    regiao[sy, sx] = True
    while True:
        crescida = regiao.copy()
        crescida[1:, :] |= regiao[:-1, :]
        crescida[:-1, :] |= regiao[1:, :]
        crescida[:, 1:] |= regiao[:, :-1]
        crescida[:, :-1] |= regiao[:, 1:]
        crescida &= pequeno
        if (crescida == regiao).all():
            break
        regiao = crescida
    mascara = Image.fromarray(regiao.astype(np.uint8) * 255).resize(
        (alfa.shape[1], alfa.shape[0]), Image.BILINEAR
    )
    # Folga de alguns pixels para não comer a borda macia do objeto.
    mascara = mascara.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(2))
    return np.asarray(mascara).astype(np.float32) / 255


def tirar_verde_da_borda(rgb: np.ndarray, alfa: np.ndarray) -> np.ndarray:
    """Na borda semitransparente, o verde do fundo vaza para o objeto: corta o excesso."""
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    teto = np.maximum(r, b) + 8
    borda = alfa < 0.98
    g_limpo = np.where(borda & (g > teto), teto, g)
    return np.stack([r, g_limpo, b], axis=-1)


def main() -> None:
    entrada, saida, sx, sy = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4])
    largura = int(sys.argv[5]) if len(sys.argv) > 5 else None

    imagem = Image.open(entrada).convert("RGB")
    rgb = np.asarray(imagem).astype(np.float32)
    alfa = chave_de_verde(rgb)
    semente = (int(sx * rgb.shape[1]), int(sy * rgb.shape[0]))
    alfa = alfa * objeto_conectado(alfa, semente)
    alfa = np.asarray(
        Image.fromarray((alfa * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))
    ).astype(np.float32) / 255
    rgb = tirar_verde_da_borda(rgb, alfa)

    resultado = Image.fromarray(
        np.dstack([np.clip(rgb, 0, 255), alfa * 255]).astype(np.uint8), "RGBA"
    )
    caixa = resultado.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    if caixa:
        resultado = resultado.crop(caixa)
    if largura and resultado.width > largura:
        resultado = resultado.resize(
            (largura, round(resultado.height * largura / resultado.width)), Image.LANCZOS
        )
    resultado.save(saida, "WEBP", quality=84, method=6)
    print(f"{saida}: {resultado.width}x{resultado.height}, recorte {caixa}")


if __name__ == "__main__":
    main()
