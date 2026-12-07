import type { InputHTMLAttributes } from 'react';

/**
 * Atributos do campo de chave PIX conforme o tipo escolhido: teclado certo no celular
 * e sem maiúscula automática nem corretor, que estragam e-mail e chave aleatória.
 */
export function atributosChavePix(tipo: string): InputHTMLAttributes<HTMLInputElement> {
  const base = { autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false, autoComplete: 'off' } as const;
  switch (tipo) {
    case 'cpf':
    case 'cnpj':
      return { ...base, inputMode: 'numeric' };
    case 'phone':
      return { ...base, inputMode: 'tel', autoComplete: 'tel' };
    case 'email':
      return { ...base, inputMode: 'email', autoComplete: 'email' };
    default:
      return { ...base, inputMode: 'text' };
  }
}
