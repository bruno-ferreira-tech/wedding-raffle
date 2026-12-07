import { VitrineHeroi } from '../../_herois/VitrineHeroi';

export const metadata = { title: 'Vitrine', robots: { index: false, follow: false } };

export default function Page() {
  return <VitrineHeroi />;
}
