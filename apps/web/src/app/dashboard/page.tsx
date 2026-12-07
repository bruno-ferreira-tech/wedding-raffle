import { PainelNoivos } from '../_painel/PainelNoivos';

export const metadata = { title: 'Painel', robots: { index: false, follow: false } };

// Painel dos noivos: visão geral (guia/telas/painel.md).
export default function PainelPage() {
  return <PainelNoivos />;
}
