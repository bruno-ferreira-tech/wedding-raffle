'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

/**
 * Copiar com retorno visível: marca o que foi copiado por alguns segundos (um timer só,
 * limpo ao desmontar) e mostra um toast de sucesso ou de falha.
 * Sem a API de clipboard (http, navegador antigo), tenta o caminho antigo por textarea.
 */
export function useCopiar(duracaoMs = 2500) {
  const [copiado, setCopiado] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copiar = useCallback(
    async (texto: string, chave: string, mensagens?: { sucesso?: string; falha?: string }): Promise<boolean> => {
      const ok = await escrever(texto);
      window.clearTimeout(timer.current);
      if (ok) {
        setCopiado(chave);
        timer.current = window.setTimeout(() => setCopiado(null), duracaoMs);
        toast.success(mensagens?.sucesso ?? 'Copiado.');
      } else {
        setCopiado(null);
        toast.error(mensagens?.falha ?? 'Não deu para copiar. Selecione o texto e copie à mão.');
      }
      return ok;
    },
    [duracaoMs],
  );

  return { copiado, copiar };
}

async function escrever(texto: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(texto);
      return true;
    }
  } catch {
    // cai no caminho antigo abaixo
  }
  try {
    const area = document.createElement('textarea');
    area.value = texto;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}
