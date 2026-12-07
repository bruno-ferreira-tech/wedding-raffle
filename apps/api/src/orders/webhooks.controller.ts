import {
  Controller,
  Headers,
  HttpCode,
  Inject,
  Logger,
  Post,
  Req,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request } from 'express';
import { mercadoPagoWebhookSecret } from '../config/env';
import { isMercadoPagoOrderId } from '../payments/mercado-pago-pix';
import { PAYMENT_PROVIDER, type PaymentProvider } from '../payments/types';
import { verifyMercadoPagoSignature } from './mercadopago-webhook';
import { OrdersService } from './orders.service';
import { verifyStripeWebhookSignature } from './stripe-webhook';

function headerValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function stringId(value: string | number | undefined): string | undefined {
  return value === undefined ? undefined : String(value);
}

/**
 * Webhooks dos provedores. Regras:
 * - nunca confiar no corpo sem verificar (assinatura no Stripe, nova
 *   consulta à API no Mercado Pago);
 * - responder 2xx só quando o aviso foi processado ou é irrelevante; se algo
 *   falhar do nosso lado, responder 5xx para o provedor tentar de novo.
 */
@Controller('webhooks')
@SkipThrottle()
export class WebhooksController {
  private readonly logger = new Logger('Webhooks');

  constructor(
    private readonly orders: OrdersService,
    @Inject(PAYMENT_PROVIDER) private readonly payments: PaymentProvider,
  ) {}

  @Post('stripe')
  @HttpCode(200)
  async stripe(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string | undefined,
  ): Promise<{ received: true }> {
    if (process.env.PAYMENT_PROVIDER !== 'stripe') {
      return { received: true };
    }

    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    const raw = req.rawBody;
    // Falha fechada: sem segredo ou sem assinatura válida, recusa.
    if (
      !secret ||
      !raw ||
      !verifyStripeWebhookSignature(raw, signature, secret)
    ) {
      throw new UnauthorizedException('Invalid Stripe signature');
    }

    const event = req.body as {
      type?: string;
      data?: {
        object?: { id?: string; status?: string; amount_received?: number };
      };
    };

    const succeeded =
      event?.type === 'payment_intent.succeeded' ||
      (event?.type === 'payment_intent.updated' &&
        event?.data?.object?.status === 'succeeded');

    if (succeeded) {
      const intent = event.data?.object;
      const chargeId = intent?.id;
      if (typeof chargeId === 'string' && chargeId.length > 0) {
        const amount =
          typeof intent?.amount_received === 'number'
            ? intent.amount_received
            : undefined;
        await this.orders.confirmPaidByProviderChargeId(chargeId, amount);
      }
    }

    return { received: true };
  }

  @Post('mercadopago')
  @HttpCode(200)
  async mercadoPago(@Req() req: Request): Promise<{ ok: true }> {
    if (
      process.env.PAYMENT_PROVIDER !== 'mercadopago' ||
      !this.payments.getChargeStatus
    ) {
      return { ok: true };
    }

    const body = (req.body ?? {}) as {
      type?: string;
      topic?: string;
      data?: { id?: string | number };
      id?: string | number;
    };
    const query = req.query as Record<string, string | undefined>;

    // API de Orders: o aviso vem com type=order e data.id = id da order
    // (`ORD01...`). Outros tipos (inclusive `payment`, da API antiga) são
    // ignorados com 200 para o Mercado Pago não ficar reenviando.
    const topic = body.type ?? body.topic ?? query.type ?? query.topic;
    if (topic && topic !== 'order') {
      return { ok: true };
    }

    // Com a chave secreta configurada, só aceita aviso assinado pelo Mercado
    // Pago. Sem ela, segue seguro porque o status é sempre reconsultado na
    // API com o nosso token; a assinatura só descarta chamadas falsas antes.
    const secret = mercadoPagoWebhookSecret();
    if (secret) {
      const valid = verifyMercadoPagoSignature({
        signatureHeader: headerValue(req.headers['x-signature']),
        requestId: headerValue(req.headers['x-request-id']),
        dataId: query['data.id'] ?? stringId(body.data?.id),
        secret,
      });
      if (!valid) {
        this.logger.warn('webhook do Mercado Pago com assinatura inválida');
        throw new UnauthorizedException('Invalid Mercado Pago signature');
      }
    }

    const rawId = body.data?.id ?? query['data.id'] ?? body.id ?? query.id;
    const orderId = rawId === undefined ? '' : String(rawId);
    // Só letras e dígitos: o id vai para a URL da API do Mercado Pago.
    if (!isMercadoPagoOrderId(orderId)) {
      return { ok: true };
    }

    // O corpo do webhook não é confiável; a fonte da verdade é a API.
    let charge;
    try {
      charge = await this.payments.getChargeStatus(orderId);
    } catch (err) {
      this.logger.warn(
        `Mercado Pago indisponível ao consultar ${orderId}: ${String(err)}`,
      );
      throw new ServiceUnavailableException('Tente novamente');
    }

    if (charge.status === 'paid') {
      await this.orders.confirmPaidByProviderChargeId(
        orderId,
        charge.amountCents,
      );
    }

    return { ok: true };
  }
}
