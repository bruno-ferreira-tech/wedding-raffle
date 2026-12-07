import { DesafiosNoivos } from '../../_painel/DesafiosNoivos';

export const metadata = { title: 'Desafios', robots: { index: false, follow: false } };

// "Desafios" no painel dos noivos (guia/telas/desafios.md).
export default function DesafiosPage() {
  return <DesafiosNoivos />;
}
