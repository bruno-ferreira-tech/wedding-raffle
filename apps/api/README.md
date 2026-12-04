# API do Corta-Gravata (NestJS)

NestJS 11 + Drizzle + PostgreSQL. Atende convidados (cartela, compra via PIX, acompanhamento do pedido), padrinhos (venda em dinheiro com PIN), noivos (painel, sorteio, saque) e o telão (SSE).

## Rodar

```bash
docker compose up -d postgres          # ou qualquer Postgres 14+
npm run db:setup --workspace=@wedding/api   # migrações + evento demo
npm run start:dev --workspace=@wedding/api
```

Variáveis em `.env.example` na raiz. A API valida a configuração ao subir e não inicia se algo obrigatório estiver faltando.

## Garantias de concorrência

| Situação | Como é garantido |
| --- | --- |
| Dois convidados no mesmo número | `UPDATE ... WHERE status = 'disponivel'` dentro de transação; só um afeta a linha, o outro recebe 409 com a lista `unavailable`. Números são reservados sempre em ordem crescente para evitar deadlock. |
| Compra no instante em que o casal fecha as vendas | A reserva segura `FOR SHARE` na linha do evento; fechar faz `UPDATE` nela, então espera as reservas em andamento e cancela as pendentes na mesma transação. |
| Webhook repetido ou simultâneo | Transição `pending → paid` condicional; só a primeira confirma. |
| PIX que chega depois da reserva vencer | Recupera os números se ainda estiverem livres e o sorteio não começou; senão marca o pedido como `refund_required` (estorno manual), nunca ignora. |
| Dois cliques em "Sacar" | Saldo calculado e saque registrado com `FOR UPDATE` no evento; o segundo clique já enxerga o primeiro. |
| Dois cliques em "Sortear" | Transação com `FOR UPDATE` + índices únicos `(evento, prêmio)` e `(evento, número)`. |

## Desempenho

- Cartela e placar: cache de 1 s por casamento, invalidado a cada venda, com coalescência (100 pedidos simultâneos viram 1 consulta). A resposta fica pronta em JSON e gzip, com ETag (o navegador recebe 304 quando nada mudou).
- Expiração de reservas e conferência de pagamentos no provedor rodam em segundo plano a cada 30 s, fora da requisição do convidado.
- Pool de 20 conexões (`DB_POOL_MAX`), `statement_timeout` de 15 s, conexão em UTC.

Teste de carga numa máquina de desenvolvimento (API e gerador de carga na mesma máquina): 100 conexões HTTP simultâneas + 100 telas SSE por 30 s resultaram em ~3.800 req/s, zero erros, zero 5xx, p99 de 60 ms na cartela.

## Segurança

- Limite por IP (generoso, porque o Wi-Fi do salão compartilha IP): 3.000/min geral; 20/min em login e cadastro; 120/min em compra; 10/min em saque.
- PIN do padrinho: 8 falhas por IP em 15 min bloqueiam com 429; PIN gerado com 6 dígitos quando o casal não define.
- Sessões assinadas com validade (7 dias para os noivos, 24 h para o padrinho). Senhas com scrypt assíncrono.
- Slug ou id inexistente responde 404; nenhum dado de um casamento vaza para outro (inclusive no SSE).
- `confirm-fake` não existe em produção.
- Saque só vai para a chave PIX cadastrada no casamento. Chave diferente no corpo do pedido dá 400; casamento sem chave cadastrada não saca.
- Pedido tem `publicToken` (devolvido só na criação). `GET /orders/:id?token=...` confere o token; com `REQUIRE_ORDER_TOKEN=true`, consulta sem token dá 404. Token errado sempre dá 404.

## Testes

```bash
npm test --workspace=@wedding/api        # unitários (sem banco)
npm run test:e2e --workspace=@wedding/api  # integração e concorrência
```

O e2e sobe sozinho um Postgres descartável (binário via npm, sem Docker) numa pasta temporária, aplica as migrações e roda os cenários: 100 convidados no mesmo número, pedidos sobrepostos, webhook repetido, PIX atrasado, SSE isolado com 100 telas, força bruta de PIN, saque e sorteio com cliques simultâneos, entradas inválidas e o token do pedido. Para usar outro banco, defina `TEST_DATABASE_URL` (os dados dele são apagados).

O fluxo do Mercado Pago tem e2e próprio com um dublê do provedor (`test/mercadopago.e2e-spec.ts`): webhook assinado, assinatura falsa, aviso repetido, Mercado Pago fora do ar, webhook que nunca chega, valor divergente e PIX pago depois do vencimento.

## Mercado Pago

Como o PIX funciona aqui:

1. `POST /orders` reserva os números e cria o pagamento PIX em `/v1/payments` (chave de idempotência por pedido, `external_reference` = id do pedido).
2. O convidado paga pelo QR Code. O Mercado Pago chama `POST /webhooks/mercadopago`.
3. A API confere a assinatura (`x-signature`, se `MERCADO_PAGO_WEBHOOK_SECRET` estiver definido), reconsulta o pagamento na API com o próprio token e confirma o pedido se estiver `approved` e com o valor certo.
4. Rede de segurança: a cada 30 s a API confere no Mercado Pago os pedidos pendentes e, antes de expirar uma reserva, pergunta se ela foi paga.

### Configurar (teste)

1. Em [Suas integrações](https://www.mercadopago.com.br/developers/panel/app), crie uma aplicação e copie o **Access Token de teste** para `MERCADO_PAGO_ACCESS_TOKEN`.
2. Crie usuários de teste (vendedor e comprador) no mesmo painel.
3. Exponha a API: `cloudflared tunnel --url http://localhost:3001` e coloque a URL gerada em `PUBLIC_API_URL`.
4. Em Webhooks, aponte para `<PUBLIC_API_URL>/webhooks/mercadopago`, marque o evento **Pagamentos** e copie a chave secreta para `MERCADO_PAGO_WEBHOOK_SECRET`.
5. `PAYMENT_PROVIDER=mercadopago` e reinicie a API.

### Ensaio antes da festa

- [ ] Pedido de 1 número: o QR aparece e o pagamento com o comprador de teste confirma sozinho no telão.
- [ ] "Simular notificação" do painel responde 200 (pagamento inexistente é ignorado).
- [ ] Derrubar o túnel, pagar, religar: o reconciliador confirma em até 30 s.
- [ ] Deixar um PIX expirar sem pagar: os números voltam para a cartela.
- [ ] Vários pagamentos ao mesmo tempo (amigos com PIX de R$ 1 em produção).
- [ ] Plano B testado: venda pelo console do padrinho.

## Saúde

- `GET /health`: processo vivo.
- `GET /health/ready`: consegue falar com o banco. Use este no balanceador.

## Escalar além de uma instância

1 instância aguenta folgadamente um casamento de 100 a 300 convidados. Para várias réplicas: `REALTIME_DRIVER=postgres` (tempo real via LISTEN/NOTIFY) e `TRUST_PROXY` com o número de proxies na frente. O limite por IP e o bloqueio de PIN são por instância.
