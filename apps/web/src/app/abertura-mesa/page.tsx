import { AberturaMesa } from '../_landing/AberturaMesa';
import { SecaoSimulador } from '../_landing/SecaoSimulador';
import { SecaoTelao } from '../_landing/SecaoTelao';
import { SecaoDuvidas, SecaoFechamento, SecaoNoite } from '../_landing/SecoesFinais';

// Landing da mesa (guia/especificacao.md), em comparação. Não substitui / nem /nova.
// Ordem pensada para nunca ter dois fundos escuros seguidos: noite, papel, noite, papel, papel, noite.
export const metadata = { title: 'Corta-Gravata · A gravata do noivo paga a lua de mel' };

export default function Page() {
  return (
    <main>
      <AberturaMesa />
      <SecaoSimulador />
      <SecaoTelao />
      <SecaoNoite />
      <SecaoDuvidas />
      <SecaoFechamento />
    </main>
  );
}
