# Escolhas por tela

Feitas em 19/11/2026 pela sessão principal, com delegação do cliente ("vou deixar as escolhas para você, mas mantém o mesmo tom que a de cadastro"). Base: as propostas desta pasta (feitas por subagentes, conferidas aqui) e as prévias do 21st.dev, vistas uma a uma. Imagem: `escolhas.png`.

Regras que valem para todas: fundo noite; dourado só para dinheiro e ação principal; Bodoni nos títulos; nada de "rifa" e "número" na interface; nada de vidro fosco, brilho colorido ou 3D; o modelo das telas de acesso (`src/app/_acesso/`) como linguagem: seletor segmentado, campos escuros, botão dourado, o telão em miniatura como peça de identidade.

| Tela | Referências escolhidas | Por quê | Descartadas |
|---|---|---|---|
| Painel dos noivos | Wallet Card 2 (saldo e ações) e Stat Card (números com tendência) | Saldo e "Sacar por PIX" no centro, métricas curtas; o telão em miniatura do cadastro fica ao lado | Finance Bento coloridos (fogem do tom), Financial Dashboard escuro genérico |
| Modo padrinho | Keypad (PIN) e Ticket Confirmation (recibo) | Uso com uma mão no salão: teclado grande e recibo claro do que foi registrado | Seat Selection (grade pequena demais no celular) |
| Pedido do convidado | QR Code em cartão e Admit One Ticket | PIX direto ao ponto; pago vira um canhoto, que combina com o picote do símbolo | Checkout Till (3D, rejeitado), Stamp Seal (pouco legível) |
| Telão da festa | Mechanical Odometer, Activity 4 e Motion Confetti | Contador mecânico conversa com a fita métrica do alfaiate; lista de PIX legível; confete 2D só no vencedor | Number Flow e FlipCountdown (menos caráter), Leaderboard Podium (não há ranking) |
| Página da festa | Quantity Stepper e Bottom Sheet | "Quero 3" resolve a escolha entre até 2.000 pedaços; resumo e botão sempre à mão | Seat Selection (só como modo secundário "escolher na gravata") |

## Correções que entram junto, independentemente do visual

* Painel: a festa criada sozinha com PIN 1234; o saldo "R$ 0,00" exibido quando o carregamento falha; o sorteio sem confirmação.
* Padrinho: unir `/padrinho` (senha única) e `/e/[slug]/padrinho` (PIN da festa) numa só.
* Telão: o QR Code gerado por um serviço externo (`api.qrserver.com`) passa a ser gerado localmente.
* Pedido: o polling que não para; o estado expirado sem ação.

## Ordem de construção sugerida

1. Página da festa e pedido (o caminho do convidado, que é por onde entra o dinheiro).
2. Painel dos noivos.
3. Telão.
4. Padrinho.

## Andamento

* 19/11/2026: página da festa construída (commit 32da252) e pedido do convidado construído (commit 1367412). Testados no banco de teste: escolha nos três modos, compra, pedido aguardando, pago e expirado; sem rolagem lateral em 375 px. Imagem: festa-e-pedido.png.
* 19/11/2026: painel dos noivos construído: visão geral (d2dddba), sorteio em três passos com confirmação (4dead58) e "A festa" (da3142e). Testados na conta de teste: saldo e telão com números reais, saque em diálogo modal, PIN 1234 recusado, sorteio com vencedor.
* 19/11/2026: telão em cenas (4cf6d20), testado com sorteio real: roleta, vencedor e confete; e modo padrinho com PIN e teclado próprio, três toques e recibo (commit a seguir), testado com venda gravada no banco.
* Pendentes e decisões para o cliente:
  * QR do telão ainda vem de serviço externo (api.qrserver.com); gerar localmente exige instalar uma biblioteca (por exemplo, qrcode).
  * Padrinho: escolha pedaço a pedaço e "Desfazer" não entraram (a API não desfaz venda). A rota antiga /padrinho, com senha única, continua no visual antigo.
  * Telão: a API não envia quantidade e valor por compra nos últimos PIX; a lista mostra nome e pedaço.
  * A rota antiga /telao (sem festa) continua no visual antigo.

