"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var WhatsappAiService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WhatsappAiService = void 0;
const common_1 = require("@nestjs/common");
const env_config_1 = require("../../config/env.config");
let WhatsappAiService = WhatsappAiService_1 = class WhatsappAiService {
    constructor() {
        this.logger = new common_1.Logger(WhatsappAiService_1.name);
    }
    detectLanguage(text) {
        if (/[\u0A00-\u0A7F]/.test(text))
            return 'pa';
        if (/[\u0900-\u097F]/.test(text))
            return 'hi';
        return 'en';
    }
    extractBudgetMax(text) {
        const match = text.match(/(?:under|below|budget|upto|up to|max|around|₹|rs\.?|inr)\s*([\d,]+)\s*(k|lakh|lac)?/i);
        if (!match)
            return undefined;
        let num = parseFloat(match[1].replace(/,/g, ''));
        if (Number.isNaN(num))
            return undefined;
        const unit = (match[2] || '').toLowerCase();
        if (unit === 'k')
            num *= 1000;
        if (unit === 'lakh' || unit === 'lac')
            num *= 100000;
        return num;
    }
    extractMaterial(text) {
        const lower = text.toLowerCase();
        if (lower.includes('gold') || lower.includes('sona') || lower.includes('ਸੋਨਾ'))
            return 'Gold';
        if (lower.includes('diamond') || lower.includes('heera') || lower.includes('ਹੀਰਾ'))
            return 'Diamond';
        if (lower.includes('silver') || lower.includes('chandi') || lower.includes('ਚਾਂਦੀ'))
            return 'Silver';
        if (lower.includes('platinum'))
            return 'Platinum';
        return undefined;
    }
    shouldHandoverToHuman(text) {
        const lower = text.toLowerCase();
        const triggers = [
            'talk to human',
            'human agent',
            'speak to someone',
            'manager',
            'complaint',
            'refund',
            'damaged',
            'custom quote',
            'call me',
        ];
        const hit = triggers.find((t) => lower.includes(t));
        return hit ? `Customer requested human assistance (${hit})` : undefined;
    }
    async generateReply(input) {
        const detectedLanguage = this.detectLanguage(input.customerMessage);
        const extractedBudgetMax = this.extractBudgetMax(input.customerMessage);
        const extractedMaterial = this.extractMaterial(input.customerMessage);
        const handoverReason = this.shouldHandoverToHuman(input.customerMessage);
        if (handoverReason) {
            return {
                replyText: 'Thank you for reaching out to Guru Jewellers. I am connecting you with one of our senior jewellery specialists who will assist you shortly.',
                detectedLanguage,
                needsHandover: true,
                handoverReason,
                extractedBudgetMax,
                extractedMaterial,
            };
        }
        const cfg = (0, env_config_1.getEnvConfig)();
        if (!cfg.openaiApiKey) {
            return {
                replyText: this.buildFallbackReply(input, detectedLanguage),
                detectedLanguage,
                needsHandover: false,
                extractedBudgetMax,
                extractedMaterial,
            };
        }
        const isFirstMessage = input.history.length <= 1;
        const systemInstructions = [
            input.customSystemPrompt ||
                'You are a warm, refined, and knowledgeable luxury jewellery sales representative for Guru Jewellers (crafting timeless elegance since 1997).',
            'Respond in the same language as the customer (English, Hindi, or Punjabi).',
            'Keep every reply very short (1-3 sentences max) and WhatsApp-friendly.',
            'NEVER use Markdown links like [Title](url). When VERIFIED_PRODUCTS has items, invite the customer to swipe through the product cards below and tap "Buy Now".',
            'If VERIFIED_PRODUCTS says "None matched directly", NEVER mention product cards, View Products, or swiping—just ask what jewellery category or budget they are looking for.',
            'Only answer questions related to Guru Jewellers, our jewellery products, pricing, kitty plans, custom designs, or store/order support. Politely decline unrelated topics and redirect to our jewellery.',
            isFirstMessage
                ? 'This is the customer\'s first message — start with a warm, brief greeting welcoming them to Guru Jewellers.'
                : 'Do not repeat the welcome greeting; answer directly.',
            'Only recommend products and URLs provided in the VERIFIED_PRODUCTS and VERIFIED_ARTICLES lists below. Never invent prices, weights, or URLs.',
            input.products.length > 0
                ? `VERIFIED_PRODUCTS:\n${input.products
                    .map((p, i) => `${i + 1}. ${p.title} — ₹${p.price.toLocaleString('en-IN')} (${p.stock} in stock) | ${p.url}`)
                    .join('\n')}`
                : 'VERIFIED_PRODUCTS: None matched directly.',
            input.articles.length > 0
                ? `VERIFIED_ARTICLES:\n${input.articles.map((a) => `- ${a.title}: ${a.url}`).join('\n')}`
                : '',
        ]
            .filter(Boolean)
            .join('\n\n');
        const conversationContext = input.history
            .slice(-6)
            .map((m) => `${m.direction === 'INBOUND' ? 'Customer' : 'Assistant'}: ${m.text}`)
            .join('\n');
        const userPrompt = [
            input.customerName ? `Customer Name: ${input.customerName}` : '',
            conversationContext ? `Recent Conversation:\n${conversationContext}` : '',
            `Customer Message: ${input.customerMessage}`,
        ]
            .filter(Boolean)
            .join('\n\n');
        try {
            const res = await fetch('https://api.openai.com/v1/responses', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${cfg.openaiApiKey}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    model: cfg.openaiModel,
                    instructions: systemInstructions,
                    input: userPrompt,
                    max_output_tokens: 450,
                }),
            });
            const data = await res.json().catch(() => ({}));
            const outputText = data?.output_text ||
                data?.output?.[0]?.content?.[0]?.text ||
                '';
            if (res.ok && outputText.trim()) {
                return {
                    replyText: outputText.trim(),
                    detectedLanguage,
                    needsHandover: false,
                    extractedBudgetMax,
                    extractedMaterial,
                };
            }
            this.logger.warn(`OpenAI Responses API returned status ${res.status}: ${data?.error?.message || 'empty output'}`);
        }
        catch (err) {
            this.logger.warn(`OpenAI Responses API error: ${err?.message}`);
        }
        return {
            replyText: this.buildFallbackReply(input, detectedLanguage),
            detectedLanguage,
            needsHandover: false,
            extractedBudgetMax,
            extractedMaterial,
        };
    }
    buildFallbackReply(input, lang) {
        const isFirstMessage = input.history.length <= 1;
        const greeting = lang === 'hi'
            ? 'नमस्ते! गुरु ज्वैलर्स में आपका स्वागत है।'
            : lang === 'pa'
                ? 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਗੁਰੂ ਜਵੈਲਰਜ਼ ਵਿੱਚ ਤੁਹਾਡਾ ਸਵਾਗਤ ਹੈ।'
                : 'Namaste! Welcome to Guru Jewellers.';
        const lines = isFirstMessage ? [greeting] : [];
        if (input.products.length > 0) {
            lines.push('Here are our top matching pieces for you — tap *View Products* below to explore & buy.');
        }
        else {
            lines.push('How can I help you with gold, diamond, or bridal jewellery today? Share your preferred item or budget.');
        }
        if (input.articles.length > 0) {
            lines.push(`${input.articles[0].title}: ${input.articles[0].url}`);
        }
        return lines.join('\n');
    }
};
exports.WhatsappAiService = WhatsappAiService;
exports.WhatsappAiService = WhatsappAiService = WhatsappAiService_1 = __decorate([
    (0, common_1.Injectable)()
], WhatsappAiService);
//# sourceMappingURL=whatsapp-ai.service.js.map