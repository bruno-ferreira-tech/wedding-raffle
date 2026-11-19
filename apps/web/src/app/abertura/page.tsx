import { AberturaFoto } from '../_landing/AberturaFoto';

// Rota de comparação: abertura sem 3D. A abertura com a gravata 3D segue em /nova.
export const metadata = { title: 'Abertura sem 3D · Corta-Gravata' };

export default function Page() {
  return (
    <main>
      <AberturaFoto />
    </main>
  );
}
