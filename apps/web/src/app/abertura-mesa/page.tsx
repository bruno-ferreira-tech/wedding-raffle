import { permanentRedirect } from 'next/navigation';

// A landing da mesa virou a página inicial.
export default function Page() {
  permanentRedirect('/');
}
