import Link from 'next/link';
import { VARIANTES } from '../_herois/variantes';

export const metadata = { title: 'Heros para comparar', robots: { index: false, follow: false } };

export default function Page() {
  const rodadas = [
    { numero: 2, titulo: 'Rodada nova: três composições diferentes' },
    { numero: 1, titulo: 'Rodada anterior: mesma composição, tons diferentes' },
  ];
  return (
    <main className="herois-indice">
      <h1>Heros para comparar</h1>
      {rodadas.map((r) => (
        <section key={r.numero} aria-labelledby={`rodada-${r.numero}`}>
          <h2 id={`rodada-${r.numero}`}>{r.titulo}</h2>
          <ul>
            {VARIANTES.filter((v) => v.rodada === r.numero).map((v) => (
              <li key={v.href}>
                <Link href={v.href}>
                  <strong>{v.nome}</strong>
                  <span>{v.descricao}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
