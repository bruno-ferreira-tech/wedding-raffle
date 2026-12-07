import { AberturaFoto } from '../_landing/AberturaFoto';

export const metadata = { title: 'Abertura sem 3D', robots: { index: false, follow: false } };

// Rota de comparação: abertura sem 3D. A abertura com a gravata 3D segue em /nova.
export default function Page() {
  return (
    <main>
      <AberturaFoto />
    </main>
  );
}
