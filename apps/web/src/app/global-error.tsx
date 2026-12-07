'use client';

// Último recurso, quando até o layout raiz falha: não há CSS do app nem fontes carregadas,
// então tudo vem inline, nas cores da noite (DESIGN.md).
export default function ErroGeral({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="pt-BR">
      <body
        style={{
          margin: 0,
          minHeight: '100dvh',
          display: 'grid',
          placeItems: 'center',
          background: '#0B1730',
          color: '#F6F8FB',
          fontFamily: 'Georgia, serif',
          padding: 24,
          textAlign: 'center',
        }}
      >
        <main style={{ maxWidth: 420 }}>
          <h1 style={{ fontSize: 32, fontWeight: 500, lineHeight: 1.15, margin: '0 0 12px' }}>Algo saiu do lugar.</h1>
          <p style={{ fontFamily: 'system-ui, sans-serif', fontSize: 16, lineHeight: 1.5, color: 'rgb(246 248 251 / 0.72)', margin: '0 0 24px' }}>
            O Corta-Gravata não carregou direito. Vale tentar de novo em alguns segundos.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              minHeight: 44,
              padding: '0 24px',
              border: 0,
              borderRadius: 12,
              background: '#E7CD8C',
              color: '#0B1730',
              fontFamily: 'system-ui, sans-serif',
              fontSize: 16,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Tentar de novo
          </button>
        </main>
      </body>
    </html>
  );
}
