"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var WhatsappCloudService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WhatsappCloudService = void 0;
const common_1 = require("@nestjs/common");
const crypto = require("crypto");
const env_config_1 = require("../../config/env.config");
let WhatsappCloudService = WhatsappCloudService_1 = class WhatsappCloudService {
    constructor() {
        this.logger = new common_1.Logger(WhatsappCloudService_1.name);
    }
    getConnectionStatus() {
        const cfg = (0, env_config_1.getEnvConfig)();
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
    verifyWebhookChallenge(mode, token, challenge) {
        const cfg = (0, env_config_1.getEnvConfig)();
        if (mode === 'subscribe' && token && token === cfg.whatsappVerifyToken && challenge) {
            return challenge;
        }
        return null;
    }
    verifySignature(rawBody, signatureHeader) {
        const cfg = (0, env_config_1.getEnvConfig)();
        if (!cfg.whatsappAppSecret) {
            return cfg.whatsappEnv === 'test';
        }
        if (!rawBody || !signatureHeader || !signatureHeader.startsWith('sha256=')) {
            return false;
        }
        const expected = 'sha256=' +
            crypto
                .createHmac('sha256', cfg.whatsappAppSecret)
                .update(rawBody)
                .digest('hex');
        const sigBuf = Buffer.from(signatureHeader);
        const expBuf = Buffer.from(expected);
        if (sigBuf.length !== expBuf.length)
            return false;
        return crypto.timingSafeEqual(sigBuf, expBuf);
    }
    async sendTextMessage(to, text, retries = 2) {
        return this.sendPayload({
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to,
            type: 'text',
            text: { preview_url: true, body: text },
        }, to, retries);
    }
    async sendInteractiveList(to, params, retries = 2) {
        const interactive = {
            type: 'list',
            body: { text: params.bodyText.slice(0, 1024) },
            action: {
                button: params.buttonText.slice(0, 20),
                sections: params.sections.map((sec) => ({
                    title: sec.title.slice(0, 24),
                    rows: sec.rows.slice(0, 10).map((row) => ({
                        id: row.id,
                        title: row.title.slice(0, 24),
                        ...(row.description ? { description: row.description.slice(0, 72) } : {}),
                    })),
                })),
            },
        };
        if (params.headerText) {
            interactive.header = { type: 'text', text: params.headerText.slice(0, 60) };
        }
        if (params.footerText) {
            interactive.footer = { text: params.footerText.slice(0, 60) };
        }
        return this.sendPayload({
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to,
            type: 'interactive',
            interactive,
        }, to, retries);
    }
    async sendInteractiveCtaUrl(to, params, retries = 2) {
        const interactive = {
            type: 'cta_url',
            body: { text: params.bodyText.slice(0, 1024) },
            action: {
                name: 'cta_url',
                parameters: {
                    display_text: params.displayText.slice(0, 20),
                    url: params.url,
                },
            },
        };
        if (params.imageId) {
            interactive.header = { type: 'image', image: { id: params.imageId } };
        }
        else if (params.imageUrl) {
            interactive.header = { type: 'image', image: { link: params.imageUrl } };
        }
        if (params.footerText) {
            interactive.footer = { text: params.footerText.slice(0, 60) };
        }
        return this.sendPayload({
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to,
            type: 'interactive',
            interactive,
        }, to, retries);
    }
    async sendInteractiveCarousel(to, params, retries = 2) {
        return this.sendPayload({
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to,
            type: 'interactive',
            interactive: {
                type: 'carousel',
                body: { text: params.bodyText.slice(0, 1024) },
                action: {
                    cards: params.cards.slice(0, 10).map((card, index) => ({
                        card_index: index,
                        type: 'cta_url',
                        header: {
                            type: 'image',
                            image: card.imageId ? { id: card.imageId } : { link: card.imageUrl },
                        },
                        body: { text: card.bodyText.slice(0, 160) },
                        action: {
                            name: 'cta_url',
                            parameters: {
                                display_text: card.displayText.slice(0, 20),
                                url: card.url,
                            },
                        },
                    })),
                },
            },
        }, to, retries);
    }
    async uploadImageMedia(imageUrl) {
        const cfg = (0, env_config_1.getEnvConfig)();
        if (!cfg.whatsappPhoneNumberId || !cfg.whatsappAccessToken)
            return null;
        try {
            let rawBuffer = null;
            const upstream = await fetch(imageUrl);
            if (upstream.ok) {
                rawBuffer = Buffer.from(await upstream.arrayBuffer());
            }
            else {
                const pathMatch = imageUrl.match(/https?:\/\/[^/]+\/(.+)$/);
                const relKey = pathMatch ? decodeURIComponent(pathMatch[1]) : null;
                if (relKey && process.env.AWS_S3_BUCKET) {
                    const s3Url = `https://${process.env.AWS_S3_BUCKET}.s3.${process.env.AWS_REGION || 'ap-south-1'}.amazonaws.com/${relKey}`;
                    const s3Res = await fetch(s3Url);
                    if (s3Res.ok) {
                        rawBuffer = Buffer.from(await s3Res.arrayBuffer());
                    }
                }
                if (!rawBuffer && relKey) {
                    const fs = require('fs');
                    const path = require('path');
                    const localPath = path.join(process.cwd(), 'uploads', relKey);
                    if (fs.existsSync(localPath)) {
                        rawBuffer = fs.readFileSync(localPath);
                    }
                }
            }
            if (!rawBuffer) {
                this.logger.warn(`uploadImageMedia: could not load ${imageUrl}`);
                return null;
            }
            const sharp = require('sharp');
            const jpegBuffer = await sharp(rawBuffer)
                .rotate()
                .resize(800, 600, { fit: 'cover', position: 'center' })
                .jpeg({ quality: 90, mozjpeg: true })
                .toBuffer();
            const form = new FormData();
            form.append('messaging_product', 'whatsapp');
            form.append('type', 'image/jpeg');
            form.append('file', new Blob([new Uint8Array(jpegBuffer)], { type: 'image/jpeg' }), 'product.jpg');
            const url = `https://graph.facebook.com/${cfg.whatsappApiVersion}/${cfg.whatsappPhoneNumberId}/media`;
            const res = await fetch(url, {
                method: 'POST',
                headers: { Authorization: `Bearer ${cfg.whatsappAccessToken}` },
                body: form,
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok && data?.id) {
                return data.id;
            }
            this.logger.warn(`WhatsApp media upload failed: ${data?.error?.message || `HTTP ${res.status}`}`);
        }
        catch (err) {
            this.logger.warn(`WhatsApp media upload error: ${err?.message}`);
        }
        return null;
    }
    async sendPayload(payload, to, retries = 2) {
        const cfg = (0, env_config_1.getEnvConfig)();
        if (!cfg.whatsappPhoneNumberId || !cfg.whatsappAccessToken) {
            this.logger.warn(`WhatsApp credentials not configured (${cfg.whatsappEnv}); skipping live send to ${to}`);
            return {
                success: false,
                error: 'WhatsApp Cloud API credentials not configured',
            };
        }
        const url = `https://graph.facebook.com/${cfg.whatsappApiVersion}/${cfg.whatsappPhoneNumberId}/messages`;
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
                const data = await res.json().catch(() => ({}));
                if (res.ok && data?.messages?.[0]?.id) {
                    return { success: true, waMessageId: data.messages[0].id };
                }
                lastError = data?.error?.message || `HTTP ${res.status}`;
                this.logger.warn(`WhatsApp send attempt ${attempt + 1} failed: ${lastError}`);
            }
            catch (err) {
                lastError = err?.message || 'Network error';
                this.logger.warn(`WhatsApp send attempt ${attempt + 1} error: ${lastError}`);
            }
        }
        return { success: false, error: lastError };
    }
};
exports.WhatsappCloudService = WhatsappCloudService;
exports.WhatsappCloudService = WhatsappCloudService = WhatsappCloudService_1 = __decorate([
    (0, common_1.Injectable)()
], WhatsappCloudService);
//# sourceMappingURL=whatsapp-cloud.service.js.map