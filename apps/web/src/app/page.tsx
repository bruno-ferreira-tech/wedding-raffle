import '@/styles/landing-nova.css';
import { AberturaMesa } from './_landing/AberturaMesa';
import { SecaoSimulador } from './_landing/SecaoSimulador';
import { SecaoTelao } from './_landing/SecaoTelao';
import { SecaoDuvidas, SecaoFechamento, SecaoNoite } from './_landing/SecoesFinais';

// Landing principal (guia/especificacao.md). Antes morava em /abertura-mesa, que agora redireciona para cá.
export const metadata = { title: { absolute: 'Corta-Gravata · A gravata do noivo paga a lua de mel' } };

// Ordem pensada para nunca ter dois fundos escuros seguidos: noite, papel, noite, papel, papel, noite.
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
