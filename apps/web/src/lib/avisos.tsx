import { toast } from 'sonner';

/**
 * Confirmação de ação num toast (o Toaster está no layout, no topo da tela: embaixo ele brigaria
 * com a gaveta de pagamento e com as abas do padrinho, que são fixas no rodapé).
 * Erros continuam perto do botão que falhou; o toast é só para o que deu certo.
 * Onde a confirmação precisa ficar (recibo do padrinho, vencedor do sorteio), a tela continua
 * mostrando: o toast é reforço, não prova.
 */
export function avisar(titulo: string, detalhe?: string): void {
  // O título em Bodoni vem no próprio elemento: não depende do CSS global
  toast.success(<span style={TITULO}>{titulo}</span>, detalhe ? { description: detalhe } : undefined);
}

const TITULO: React.CSSProperties = {
  fontFamily: 'var(--cg-fonte-titulo)',
  fontSize: '1.0625rem',
  fontWeight: 600,
  lineHeight: 1.25,
};
