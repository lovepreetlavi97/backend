import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';
import { getEnvConfig } from '../../config/env.config';

export interface WhatsAppSendResult {
  success: boolean;
  waMessageId?: string;
  error?: string;
}

@Injectable()
export class WhatsappCloudService {
  private readonly logger = new Logger(WhatsappCloudService.name);

  getConnectionStatus() {
    const cfg = getEnvConfig();
    const configured = Boolean(cfg.whatsappPhoneNumberId && cfg.whatsappAccessToken);
    return {
      environment: cfg.whatsappEnv,
      apiVersion: cfg.whatsappApiVersion,
      phoneNumberIdConfigured: Boolean(cfg.whatsappPhoneNumberId),
      accessTokenConfigured: Boolean(cfg.whatsappAccessToken),
      appSecretConfigured: Boolean(cfg.whatsappAppSecret),
      openaiConfigured: Boolean(cfg.openaiApiKey),
      connected: configured,
    };
  }

  verifyWebhookChallenge(mode?: string, token?: string, challenge?: string): string | null {
    const cfg = getEnvConfig();
    if (mode === 'subscribe' && token && token === cfg.whatsappVerifyToken && challenge) {
      return challenge;
    }
    return null;
  }

  verifySignature(rawBody: Buffer | string | undefined, signatureHeader?: string): boolean {
    const cfg = getEnvConfig();
    if (!cfg.whatsappAppSecret) {
      // Allow in local test mode when app secret is not configured
      return cfg.whatsappEnv === 'test';
    }
    if (!rawBody || !signatureHeader || !signatureHeader.startsWith('sha256=')) {
      return false;
    }
    const expected =
      'sha256=' +
      crypto
        .createHmac('sha256', cfg.whatsappAppSecret)
        .update(rawBody)
        .digest('hex');
    const sigBuf = Buffer.from(signatureHeader);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length) return false;
    return crypto.timingSafeEqual(sigBuf, expBuf);
  }

  async sendTextMessage(to: string, text: string, retries = 2): Promise<WhatsAppSendResult> {
    const cfg = getEnvConfig();
    if (!cfg.whatsappPhoneNumberId || !cfg.whatsappAccessToken) {
      this.logger.warn(`WhatsApp credentials not configured (${cfg.whatsappEnv}); skipping live send to ${to}`);
      return {
        success: false,
        error: 'WhatsApp Cloud API credentials not configured',
      };
    }

    const url = `https://graph.facebook.com/${cfg.whatsappApiVersion}/${cfg.whatsappPhoneNumberId}/messages`;
    const payload = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to,
      type: 'text',
      text: { preview_url: true, body: text },
    };

    let lastError = 'Unknown error';
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfg.whatsappAccessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });
        const data: any = await res.json().catch(() => ({}));
        if (res.ok && data?.messages?.[0]?.id) {
          return { success: true, waMessageId: data.messages[0].id };
        }
        lastError = data?.error?.message || `HTTP ${res.status}`;
        this.logger.warn(`WhatsApp send attempt ${attempt + 1} failed: ${lastError}`);
      } catch (err: any) {
        lastError = err?.message || 'Network error';
        this.logger.warn(`WhatsApp send attempt ${attempt + 1} error: ${lastError}`);
      }
    }

    return { success: false, error: lastError };
  }
}

