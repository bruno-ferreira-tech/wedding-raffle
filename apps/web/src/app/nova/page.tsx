import { FitaHeroi } from '../_herois/FitaHeroi';
import { SecaoTelao } from '../_landing/SecaoTelao';
import { SecaoSimulador } from '../_landing/SecaoSimulador';

// Landing nova em construção, seção por seção. Plano em apps/web/referencia/PLANO-LANDING.md.
// Quando todas as seções estiverem fechadas, isto passa a ser a página inicial.
export const metadata = { title: 'Landing nova', robots: { index: false, follow: false } };

export default function Page() {
  return (
    <main>
      <FitaHeroi naComparacao={false} />
      <SecaoTelao />
      <SecaoSimulador />
    </main>
  );
}
