'use client';

import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { ApiError, createDashboardEvent, registerCouple } from '@/lib/api';
import { BotaoGoogle, Campo, Moldura, Passos, estilo } from './Moldura';
import { PreviaFesta } from './PreviaFesta';
import {
  SENHA_MINIMA,
  TAMANHOS,
  VALORES_SUGERIDOS,
  VALOR_MAXIMO,
  VALOR_MINIMO,
  erroDaSenha,
  erroDoEmail,
  erroDoPin,
  erroDoValor,
  mascararTelefone,
} from './regras';

/*
 * Cadastro em dois passos (guia/especificacao-acesso.md), no modelo das referências 4 e 6 do 21st.dev:
 * passos no topo do formulário e, ao lado, a prévia do telão da festa com o valor e o tamanho escolhidos.
 * 1. a gravata de vocês (casal, data, valor e tamanho);
 * 2. a conta (Google em breve, e-mail, senha, WhatsApp, PIN do padrinho, aceite).
 * A festa nasce com o valor, o tamanho e o PIN escolhidos; nada é fixo.
 */

type Erros = Partial<Record<'casal' | 'valor' | 'email' | 'senha' | 'pin' | 'aceite', string>>;

const PASSOS = ['A gravata', 'A conta'];

export function CadastroTela() {
  const router = useRouter();
  const [passo, setPasso] = useState<1 | 2>(1);
  const [casal, setCasal] = useState('');
  const [data, setData] = useState('');
  const [valor, setValor] = useState<number>(20);
  const [outroAtivo, setOutroAtivo] = useState(false);
  const [outro, setOutro] = useState('');
  const [tamanho, setTamanho] = useState<number>(500);
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [telefone, setTelefone] = useState('');
  const [pin, setPin] = useState('');
  const [aceite, setAceite] = useState(false);
  const [erros, setErros] = useState<Erros>({});
  const [falha, setFalha] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const titulo = useRef<HTMLHeadingElement>(null);
  const primeiraVez = useRef(true);

  const valorEscolhido = outroAtivo ? Number(outro) || 0 : valor;

  // Ao trocar de passo, o foco vai para o título do passo novo
  useEffect(() => {
    if (primeiraVez.current) {
      primeiraVez.current = false;
      return;
    }
    titulo.current?.focus();
  }, [passo]);

  // O foco vai para o primeiro campo com erro só depois de enviar, não a cada correção
  const pedirFoco = useRef(false);
  useEffect(() => {
    if (!pedirFoco.current) return;
    pedirFoco.current = false;
    document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [erros]);
  const limpar = (campo: keyof Erros) => setErros((atual) => (atual[campo] ? { ...atual, [campo]: undefined } : atual));

  function avancar(e: FormEvent) {
    e.preventDefault();
    const novos: Erros = {};
    if (!casal.trim()) novos.casal = 'Escrevam o nome de vocês dois.';
    const ev = erroDoValor(valorEscolhido);
    if (ev) novos.valor = ev;
    pedirFoco.current = true;
    setErros(novos);
    if (Object.keys(novos).length === 0) setPasso(2);
  }

  function criar(e: FormEvent) {
    e.preventDefault();
    setFalha(null);
    const novos: Erros = {};
    const ee = erroDoEmail(email);
    if (ee) novos.email = ee;
    const es = erroDaSenha(senha);
    if (es) novos.senha = es;
    const ep = erroDoPin(pin);
    if (ep) novos.pin = ep;
    if (!aceite) novos.aceite = 'Para criar a conta, é preciso aceitar os termos.';
    pedirFoco.current = true;
    setErros(novos);
    if (Object.keys(novos).length > 0) return;

    iniciar(async () => {
      try {
        await registerCouple({
          name: casal.trim(),
          email: email.trim(),
          password: senha,
          phone: telefone.replace(/\D/g, '') || undefined,
        });
        await createDashboardEvent({
          coupleNames: casal.trim(),
          title: `Casamento de ${casal.trim()}`,
          eventDate: data || undefined,
          ticketPriceCents: valorEscolhido * 100,
          totalNumbers: tamanho,
          themeId: 'champagne-navy',
          padrinhoPin: pin,
        });
        toast.success('A gravata de vocês está pronta.');
        router.push('/dashboard');
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) {
          pedirFoco.current = true;
          setErros({ email: 'Esse e-mail já tem conta. Entrem pelo painel.' });
          return;
        }
        setFalha(err instanceof Error ? err.message : 'Não foi possível criar a conta agora. Tentem de novo.');
      }
    });
  }

  return (
    <Moldura
      previa={<PreviaFesta casal={casal} valor={valorEscolhido > 0 ? valorEscolhido : valor} tamanho={tamanho} />}
      link={{ href: '/login', pergunta: 'Já têm conta?', texto: 'Entrar' }}
    >
      <Passos atual={passo} nomes={PASSOS} />

      {passo === 1 ? (
        <form key="p1" className={estilo.passoEntra} onSubmit={avancar} noValidate>
          <h1 ref={titulo} tabIndex={-1} className={estilo.titulo}>
            A gravata de vocês
          </h1>
          <p className={estilo.apoio}>Vocês escolhem quanto vale cada pedaço, e o telão da festa já mostra como fica.</p>

          <div className={estilo.campos}>
            <div className={estilo.linhaDupla}>
              <Campo
                rotulo="Nomes do casal"
                placeholder="Marina e Bruno"
                autoComplete="off"
                autoCapitalize="words"
                enterKeyHint="next"
                value={casal}
                onChange={(e) => {
                  setCasal(e.target.value);
                  limpar('casal');
                }}
                erro={erros.casal}
              />
              <Campo rotulo="Data da festa" type="date" value={data} onChange={(e) => setData(e.target.value)} />
            </div>

            <fieldset className={estilo.campo}>
              <legend className={estilo.rotulo}>Valor de cada pedaço</legend>
              <div className={estilo.segmentos}>
                {VALORES_SUGERIDOS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    className={estilo.segmento}
                    aria-pressed={!outroAtivo && valor === v}
                    onClick={() => {
                      setValor(v);
                      setOutroAtivo(false);
                      limpar('valor');
                    }}
                  >
                    R$ {v}
                  </button>
                ))}
                <button
                  type="button"
                  className={estilo.segmento}
                  aria-pressed={outroAtivo}
                  onClick={() => setOutroAtivo(true)}
                >
                  Outro
                </button>
              </div>
              {outroAtivo ? (
                <Campo
                  rotulo="Valor em reais"
                  inputMode="numeric"
                  placeholder={`${VALOR_MINIMO} a ${VALOR_MAXIMO}`}
                  className={estilo.outroValor}
                  autoFocus
                  value={outro}
                  onChange={(e) => {
                    setOutro(e.target.value.replace(/\D/g, '').slice(0, 3));
                    limpar('valor');
                  }}
                  erro={erros.valor}
                />
              ) : null}
            </fieldset>

            <fieldset className={estilo.campo}>
              <legend className={estilo.rotulo}>De quantos pedaços é a gravata</legend>
              <div className={estilo.segmentos}>
                {TAMANHOS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={estilo.segmento}
                    aria-pressed={tamanho === t}
                    onClick={() => setTamanho(t)}
                  >
                    {t.toLocaleString('pt-BR')}
                  </button>
                ))}
              </div>
              <p className={estilo.dica}>Para 150 convidados, 500 pedaços costuma sobrar.</p>
            </fieldset>
          </div>

          <div className={estilo.acoes}>
            <button type="submit" className={estilo.botao}>
              Continuar
            </button>
          </div>
        </form>
      ) : (
        <form key="p2" className={estilo.passoEntra} onSubmit={criar} noValidate>
          <h1 ref={titulo} tabIndex={-1} className={estilo.titulo}>
            A conta de vocês
          </h1>
          <p className={estilo.apoio}>É por ela que vocês acompanham a festa e sacam o dinheiro no PIX.</p>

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
              autoComplete="new-password"
              dica={`Pelo menos ${SENHA_MINIMA} caracteres.`}
              value={senha}
              onChange={(e) => {
                setSenha(e.target.value);
                limpar('senha');
              }}
              erro={erros.senha}
            />
            <div className={estilo.linhaDupla}>
              <Campo
                rotulo="WhatsApp (opcional)"
                type="tel"
                autoComplete="tel-national"
                inputMode="tel"
                placeholder="(11) 99999-9999"
                value={telefone}
                onChange={(e) => setTelefone(mascararTelefone(e.target.value))}
              />
              <Campo
                rotulo="PIN dos padrinhos"
                inputMode="numeric"
                autoComplete="off"
                placeholder="4 números"
                maxLength={4}
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                  limpar('pin');
                }}
                erro={erros.pin}
              />
            </div>
            <p className={estilo.dica}>
              O PIN é para os padrinhos registrarem quem paga em dinheiro vivo. Evitem 1234 e números repetidos.
            </p>
            <div className={estilo.campo}>
              <label className={estilo.aceite}>
                <input
                  type="checkbox"
                  checked={aceite}
                  onChange={(e) => {
                    setAceite(e.target.checked);
                    limpar('aceite');
                  }}
                  aria-invalid={erros.aceite ? true : undefined}
                  aria-describedby={erros.aceite ? 'aceite-erro' : undefined}
                />
                <span>Li e aceito os termos de uso e a política de privacidade.</span>
              </label>
              {erros.aceite ? (
                <p id="aceite-erro" className={estilo.erro}>
                  {erros.aceite}
                </p>
              ) : null}
            </div>
          </div>

          {falha ? (
            <p className={estilo.alerta} role="alert">
              {falha}
            </p>
          ) : null}

          <div className={estilo.acoes}>
            <button type="submit" className={estilo.botao} disabled={enviando} aria-busy={enviando}>
              {enviando ? 'Criando a gravata…' : 'Criar a gravata de vocês'}
            </button>
            <button
              type="button"
              className={estilo.voltar}
              onClick={() => {
                setErros({});
                setPasso(1);
              }}
            >
              Voltar para a gravata
            </button>
          </div>
        </form>
      )}
    </Moldura>
  );
}
