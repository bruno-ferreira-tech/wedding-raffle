'use client';

import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { ApiError, loginCouple } from '@/lib/api';
import { BotaoGoogle, Campo, Moldura, estilo } from '../_acesso/Moldura';
import { PreviaFesta } from '../_acesso/PreviaFesta';
import { erroDoEmail } from '../_acesso/regras';

/* Entrar no painel dos noivos (guia/especificacao-acesso.md). */

type Erros = Partial<Record<'email' | 'senha', string>>;

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erros, setErros] = useState<Erros>({});
  const [falha, setFalha] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  // O foco vai para o primeiro campo com erro só depois de enviar, não a cada correção
  const pedirFoco = useRef(false);
  useEffect(() => {
    if (!pedirFoco.current) return;
    pedirFoco.current = false;
    document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [erros]);
  const limpar = (campo: keyof Erros) => setErros((atual) => (atual[campo] ? { ...atual, [campo]: undefined } : atual));

  function entrar(e: FormEvent) {
    e.preventDefault();
    setFalha(null);
    const novos: Erros = {};
    const ee = erroDoEmail(email);
    if (ee) novos.email = ee;
    if (!senha) novos.senha = 'Informem a senha.';
    pedirFoco.current = true;
    setErros(novos);
    if (Object.keys(novos).length > 0) return;

    iniciar(async () => {
      try {
        await loginCouple({ email: email.trim(), password: senha });
        toast.success('Bem-vindos de volta.');
        router.push('/dashboard');
      } catch (err) {
        setFalha(
          err instanceof ApiError && err.status === 401
            ? 'E-mail ou senha não conferem.'
            : 'Não foi possível entrar agora. Tentem de novo.',
        );
      }
    });
  }

  return (
    <Moldura
      previa={<PreviaFesta valor={20} tamanho={500} />}
      link={{ href: '/cadastro', pergunta: 'Ainda não têm a gravata?', texto: 'Criar' }}
    >
        <form onSubmit={entrar} noValidate>
          <h1 id="entrar-titulo" className={estilo.titulo}>
            Bem-vindos de volta.
          </h1>
          <p className={estilo.apoio}>Acompanhem a gravata, o telão e o saldo da festa.</p>

          <div className={estilo.acoes}>
            <BotaoGoogle />
          </div>
          <p className={estilo.divisor}>ou com e-mail</p>

          <div className={estilo.campos}>
            <Campo
              rotulo="E-mail"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="next"
              placeholder="noivos@exemplo.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                limpar('email');
              }}
              erro={erros.email}
            />
            <Campo
              rotulo="Senha"
              senha
              autoComplete="current-password"
              value={senha}
              onChange={(e) => {
                setSenha(e.target.value);
                limpar('senha');
              }}
              erro={erros.senha}
            />
          </div>

          {falha ? (
            <p className={estilo.alerta} role="alert">
              {falha}
            </p>
          ) : null}

          <div className={estilo.acoes}>
            <button type="submit" className={estilo.botao} disabled={enviando} aria-busy={enviando}>
              {enviando ? 'Entrando…' : 'Entrar no painel'}
            </button>
          </div>
        </form>
    </Moldura>
  );
}
