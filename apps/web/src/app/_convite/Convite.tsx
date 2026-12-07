import estilo from './convite.module.css';

/** Peças da linguagem do telão para as telas do app (guia/telas/linguagem-das-telas.md). */

export { estilo as convite };

/** Filetes dourados com um losango no meio. */
export function Ornamento({ largura, className }: { largura?: number; className?: string }) {
  return (
    <span
      className={className ? `${estilo.ornamento} ${className}` : estilo.ornamento}
      style={largura ? ({ ['--largura-ornamento' as string]: `${largura}px` } as React.CSSProperties) : undefined}
      aria-hidden="true"
    />
  );
}

/** "Bruno & Carol" com o "&" em itálico dourado, como em convite. */
export function Casal({ nomes }: { nomes: string }) {
  const partes = nomes.split(/\s+(?:&|e)\s+/);
  if (partes.length !== 2) return <>{nomes}</>;
  return (
    <>
      {partes[0]} <span className={estilo.e}>&amp;</span> {partes[1]}
    </>
  );
}
