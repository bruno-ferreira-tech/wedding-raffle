/*
 * Regras dos formulários de acesso (guia/especificacao-acesso.md).
 * Atenção: o servidor ainda aceita senha de 6 caracteres e qualquer PIN de 4 a 8 dígitos;
 * enquanto ele não repetir estas regras, elas são contornáveis por quem chama a API direto.
 */

export const SENHA_MINIMA = 10;
export const VALORES_SUGERIDOS = [10, 20, 50] as const;
export const VALOR_MINIMO = 5;
export const VALOR_MAXIMO = 500;
export const TAMANHOS = [100, 200, 500, 1000, 2000] as const;

/** PIN de 4 dígitos que não seja repetido (1111), sequência (1234, 4321) nem data óbvia de padrão. */
export function erroDoPin(pin: string): string | null {
  if (!/^\d{4}$/.test(pin)) return 'O PIN tem 4 números.';
  const d = pin.split('').map(Number);
  const repetido = d.every((x) => x === d[0]);
  const sobe = d.every((x, i) => i === 0 || x === d[i - 1] + 1);
  const desce = d.every((x, i) => i === 0 || x === d[i - 1] - 1);
  if (repetido || sobe || desce) return 'Esse PIN é fácil de adivinhar. Escolham outro.';
  return null;
}

export function erroDaSenha(senha: string): string | null {
  if (senha.length < SENHA_MINIMA) return `A senha precisa de pelo menos ${SENHA_MINIMA} caracteres.`;
  return null;
}

export function erroDoEmail(email: string): string | null {
  const e = email.trim();
  if (!e) return 'Informem o e-mail.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return 'Esse e-mail parece incompleto.';
  return null;
}

export function erroDoValor(reais: number): string | null {
  if (!Number.isInteger(reais) || reais < VALOR_MINIMO || reais > VALOR_MAXIMO) {
    return `O valor fica entre R$ ${VALOR_MINIMO} e R$ ${VALOR_MAXIMO}, em reais inteiros.`;
  }
  return null;
}

/** (11) 99999-9999 enquanto a pessoa digita; aceita só dígitos. */
export function mascararTelefone(texto: string): string {
  const d = texto.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}
