import { permanentRedirect } from 'next/navigation';

export const metadata = { title: 'Abertura da mesa', robots: { index: false, follow: false } };

// A landing da mesa virou a página inicial.
export default function Page() {
  permanentRedirect('/');
}
