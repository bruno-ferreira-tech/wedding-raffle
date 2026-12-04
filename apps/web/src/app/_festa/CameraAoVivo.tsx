'use client';

import { useEffect, useRef, useState } from 'react';
import { FOTO_QUALIDADE, dimensoesReduzidas, motivoSemCamera } from './desafios';
import estilo from './desafios.module.css';

/*
 * Câmera dentro da página (guia/telas/desafios.md): a foto é tirada na hora,
 * sem opção de galeria, para que uma foto antiga ou de outra festa não entre.
 * Se a câmera não abrir, avisa o pai, que oferece escolher do celular.
 */

type Lado = 'environment' | 'user';

export function CameraAoVivo({
  desafio,
  onFoto,
  onSemCamera,
  onCancelar,
}: {
  desafio: string;
  onFoto: (dataUrl: string) => void;
  onSemCamera: (motivo: string) => void;
  onCancelar: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const fluxo = useRef<MediaStream | null>(null);
  const [lado, setLado] = useState<Lado>('environment');
  const [pronta, setPronta] = useState(false);

  // Abre (ou troca) a câmera; sempre desliga a anterior, inclusive ao sair
  useEffect(() => {
    let cancelado = false;
    setPronta(false);
    navigator.mediaDevices
      .getUserMedia({
        video: {
          facingMode: lado,
          width: { ideal: 1920 },
          height: { ideal: 1440 },
        },
        audio: false,
      })
      .then(async (s) => {
        if (cancelado) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        fluxo.current = s;
        const v = video.current;
        if (!v) return;
        v.srcObject = s;
        await v.play().catch(() => undefined);
        if (!cancelado) setPronta(true);
      })
      .catch((err: unknown) => {
        if (!cancelado) onSemCamera(motivoSemCamera(err));
      });
    return () => {
      cancelado = true;
      fluxo.current?.getTracks().forEach((t) => t.stop());
      fluxo.current = null;
    };
  }, [lado, onSemCamera]);

  function tirar() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const { largura, altura } = dimensoesReduzidas(v.videoWidth, v.videoHeight);
    const tela = document.createElement('canvas');
    tela.width = largura;
    tela.height = altura;
    const ctx = tela.getContext('2d');
    if (!ctx) return;
    // A prévia da câmera da frente é espelhada; a foto sai como os outros veem
    ctx.drawImage(v, 0, 0, largura, altura);
    onFoto(tela.toDataURL('image/jpeg', FOTO_QUALIDADE));
  }

  return (
    <div className={estilo.camera} role="dialog" aria-modal="true" aria-label={`Câmera: ${desafio}`}>
      <p className={estilo.cameraDesafio}>{desafio}</p>
      <video
        ref={video}
        className={estilo.cameraVideo}
        data-frente={lado === 'user' ? '' : undefined}
        playsInline
        muted
        autoPlay
        aria-hidden="true"
      />
      {!pronta ? <p className={estilo.cameraAviso}>Abrindo a câmera…</p> : null}
      <div className={estilo.cameraControles}>
        <button type="button" className={estilo.cameraLateral} onClick={onCancelar}>
          Cancelar
        </button>
        <button
          type="button"
          className={estilo.obturador}
          disabled={!pronta}
          onClick={tirar}
          aria-label="Tirar a foto"
        />
        <button
          type="button"
          className={estilo.cameraLateral}
          onClick={() => setLado((l) => (l === 'environment' ? 'user' : 'environment'))}
          aria-label={lado === 'environment' ? 'Usar a câmera da frente' : 'Usar a câmera de trás'}
        >
          Virar
        </button>
      </div>
    </div>
  );
}
