import { ConfigurarFesta } from '../../_painel/ConfigurarFesta';

export const metadata = { title: 'A festa', robots: { index: false, follow: false } };

// "A festa" no painel dos noivos (guia/telas/painel.md).
export default function ConfigurarPage() {
  return <ConfigurarFesta />;
}
