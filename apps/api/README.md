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
| Pedido por quantidade (`{ "quantity": 3 }`) | A API sorteia os números livres dentro da transação com `ORDER BY random() ... FOR UPDATE SKIP LOCKED`: pedidos simultâneos pulam as linhas que outro acabou de pegar e recebem números diferentes, sem esperar e sem 409. Sem números suficientes, 409 com `available` ("Restam só 2 pedaços."). Antes de recusar, libera reservas vencidas da gravata e tenta de novo. |
| Dois convidados no mesmo número (modo antigo, `numberIds`) | `UPDATE ... WHERE status = 'disponivel'` dentro de transação; só um afeta a linha, o outro recebe 409 com a lista `unavailable`. Números são reservados sempre em ordem crescente para evitar deadlock. |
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
- Pedido tem `publicToken` (devolvido só na criação). `GET /orders/:id?token=...` confere o token; com `REQUIRE_ORDER_TOKEN` ligado (padrão; só `false` desliga), consulta sem token dá 404. Token errado sempre dá 404.

## Testes

```bash
npm test --workspace=@wedding/api        # unitários (sem banco)
npm run test:e2e --workspace=@wedding/api  # integração e concorrência
```

O e2e sobe sozinho um Postgres descartável (binário via npm, sem Docker) numa pasta temporária, aplica as migrações e roda os cenários: 100 convidados no mesmo número, pedidos sobrepostos, webhook repetido, PIX atrasado, SSE isolado com 100 telas, força bruta de PIN, saque e sorteio com cliques simultâneos, entradas inválidas e o token do pedido. Para usar outro banco, defina `TEST_DATABASE_URL` (os dados dele são apagados).

O fluxo do Mercado Pago tem e2e próprio com um dublê do provedor (`test/mercadopago.e2e-spec.ts`): webhook assinado, assinatura falsa, aviso repetido, aviso da API antiga, Mercado Pago fora do ar, webhook que nunca chega, valor divergente, PIX pago depois do vencimento e cancelamento do PIX quando a reserva vence.

## Mercado Pago

A integração usa a **API de Orders** (`/v1/orders`), que substitui a antiga `/v1/payments`. Como o PIX funciona aqui:

1. `POST /orders` reserva os números e cria uma order PIX no Mercado Pago (`type: online`, `processing_mode: automatic`, chave de idempotência por pedido, `external_reference` = id do pedido). O id da order (`ORD01...`) fica em `provider_charge_id`.
2. O convidado paga pelo QR Code. O Mercado Pago chama `POST /webhooks/mercadopago` com `type=order`.
3. A API confere a assinatura (`x-signature`, se `MERCADO_PAGO_WEBHOOK_SECRET` estiver definido; o id da order entra em minúsculas no manifesto), reconsulta a order com o próprio token e confirma o pedido se ela estiver `processed` e com o valor certo.
4. Rede de segurança: a cada 30 s a API confere no Mercado Pago os pedidos pendentes e, antes de expirar uma reserva, pergunta se ela foi paga.
5. Reserva vencida sem pagamento: a API cancela a order no Mercado Pago (`/v1/orders/{id}/cancel`) e devolve os números. Se o cancelamento falhar, os números voltam mesmo assim, e um pagamento que chegue depois segue o fluxo de pagamento atrasado (recupera os números ou marca para estorno).

O prazo mínimo de um PIX na API de Orders é de 30 minutos. Com `RESERVATION_MINUTES` menor que isso, o QR Code nasce com 30 minutos e é cancelado quando a reserva vence (passo 5).

### Configurar (teste)

1. Em [Suas integrações](https://www.mercadopago.com.br/developers/panel/app), crie uma aplicação **Checkout Transparente** com tipo **API de Orders** e copie o **Access Token de teste** para `MERCADO_PAGO_ACCESS_TOKEN`.
2. A conta precisa ter uma **chave PIX cadastrada** para gerar QR Code.
3. Exponha a API com HTTPS público (domínio do Dokploy ou `cloudflared tunnel --url http://localhost:3001`).
4. Em Webhooks, aponte para `https://<sua-api>/webhooks/mercadopago`, marque o evento **Order** e copie a chave secreta para `MERCADO_PAGO_WEBHOOK_SECRET`. A URL do webhook é configurada só no painel; a API não envia `notification_url`.
5. `PAYMENT_PROVIDER=mercadopago` e reinicie a API.

Pagamento de teste: compre um número com o nome do comprador **APRO**. Com credenciais de teste, o Mercado Pago aprova esse PIX sozinho e o pedido deve ficar pago sem ninguém pagar o QR Code.

### Ensaio antes da festa

- [ ] Pedido de 1 número com o nome APRO (credenciais de teste): o QR aparece e o pedido fica pago sozinho no telão.
- [ ] Teste de notificação do painel responde 200 (order inexistente é ignorada) e o log não mostra "assinatura inválida".
- [ ] Derrubar o túnel, pagar, religar: o reconciliador confirma em até 30 s.
- [ ] Deixar um PIX expirar sem pagar: os números voltam para a cartela e a order aparece cancelada no painel.
- [ ] Vários pagamentos ao mesmo tempo (amigos com PIX de R$ 1 em produção).
- [ ] Plano B testado: venda pelo console do padrinho.

## Saúde

- `GET /health`: processo vivo.
- `GET /health/ready`: consegue falar com o banco. Use este no balanceador.

## Escalar além de uma instância

1 instância aguenta folgadamente um casamento de 100 a 300 convidados. Para várias réplicas: `REALTIME_DRIVER=postgres` (tempo real via LISTEN/NOTIFY) e `TRUST_PROXY` com o número de proxies na frente. O limite por IP e o bloqueio de PIN são por instância.
