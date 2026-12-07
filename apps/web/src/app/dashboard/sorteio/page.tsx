import { SorteioNoivos } from '../../_painel/SorteioNoivos';

export const metadata = { title: 'Sorteio', robots: { index: false, follow: false } };

// Sorteio no painel dos noivos (guia/telas/painel.md).
export default function SorteioPage() {
  return <SorteioNoivos />;
}
