import { ApiError } from './api';

/**
 * Frase para quando um pedido à API falha e a tela não tem tratamento próprio
 * para aquele caso. Separa o que é do convidado (sem internet) do que é nosso
 * (o servidor respondeu com erro): dizer "sem conexão" quando a conexão
 * funcionou manda a pessoa procurar o problema no lugar errado.
 *
 * `consequencia` diz o que não aconteceu, ex.: "A foto não foi enviada."
 */
export function descreverFalha(erro: unknown, consequencia: string): string {
  if (erro instanceof ApiError) {
    if (erro.status >= 500) return `O servidor falhou agora. ${consequencia} Tentem de novo em instantes.`;
    // Outras recusas do servidor já vêm com uma frase em português
    return `${erro.message} ${consequencia}`;
  }
  // fetch rejeitado: sem internet, servidor fora do ar ou bloqueio do navegador
  return `Sem conexão. ${consequencia} Tentem de novo.`;
}
