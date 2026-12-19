"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var WhatsappService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WhatsappService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
const whatsapp_cloud_service_1 = require("./whatsapp-cloud.service");
const whatsapp_catalog_service_1 = require("./whatsapp-catalog.service");
const whatsapp_ai_service_1 = require("./whatsapp-ai.service");
let WhatsappService = WhatsappService_1 = class WhatsappService {
    constructor(prisma, cloud, catalog, ai) {
        this.prisma = prisma;
        this.cloud = cloud;
        this.catalog = catalog;
        this.ai = ai;
        this.logger = new common_1.Logger(WhatsappService_1.name);
    }
    async getOrCreateConfig() {
        let cfg = await this.prisma.whatsappAiConfig.findUnique({ where: { key: 'default' } });
        if (!cfg) {
            cfg = await this.prisma.whatsappAiConfig.create({
                data: {
                    key: 'default',
                    aiEnabled: true,
                    maxRecommendations: 3,
                    welcomeMessage: 'Namaste! Welcome to Guru Jewellers (Since 1997). How may I assist you today?',
                    handoverMessage: 'Connecting you with a senior Guru Jewellers specialist.',
                },
            });
        }
        return cfg;
    }
    async updateConfig(data) {
        await this.getOrCreateConfig();
        return this.prisma.whatsappAiConfig.update({
            where: { key: 'default' },
            data,
        });
    }
    async handleWebhookPayload(body) {
        const entries = body?.entry || [];
        for (const entry of entries) {
            for (const change of entry?.changes || []) {
                const value = change?.value;
                if (!value)
                    continue;
                if (Array.isArray(value.statuses)) {
                    for (const st of value.statuses) {
                        await this.handleStatusUpdate(st);
                    }
                }
                if (Array.isArray(value.messages)) {
                    const contacts = value.contacts || [];
                    for (const msg of value.messages) {
                        const contact = contacts.find((c) => c.wa_id === msg.from);
                        const customerName = contact?.profile?.name || undefined;
                        await this.handleIncomingMessage(msg, customerName);
                    }
                }
            }
        }
        return { received: true };
    }
    async handleStatusUpdate(st) {
        const waMessageId = st?.id;
        const rawStatus = (st?.status || '').toUpperCase();
        if (!waMessageId || !rawStatus)
            return;
        const statusMap = {
            SENT: 'SENT',
            DELIVERED: 'DELIVERED',
            READ: 'READ',
            FAILED: 'FAILED',
        };
        const mapped = statusMap[rawStatus];
        if (!mapped)
            return;
        const errorMessage = mapped === 'FAILED'
            ? st?.errors?.[0]?.title || st?.errors?.[0]?.message || 'Delivery failed'
            : undefined;
        await this.prisma.whatsappMessage.updateMany({
            where: { waMessageId },
            data: {
                status: mapped,
                ...(errorMessage ? { errorMessage } : {}),
            },
        });
    }
    async handleIncomingMessage(msg, customerName) {
        const waMessageId = msg?.id;
        const phone = msg?.from;
        const interactiveReplyId = msg?.interactive?.list_reply?.id || msg?.interactive?.button_reply?.id;
        const text = msg?.text?.body ||
            msg?.button?.text ||
            msg?.interactive?.list_reply?.title ||
            msg?.interactive?.button_reply?.title ||
            '';
        if (!phone || !text.trim())
            return;
        if (waMessageId) {
            const existing = await this.prisma.whatsappMessage.findUnique({
                where: { waMessageId },
            });
            if (existing) {
                this.logger.debug(`Duplicate webhook ignored for waMessageId=${waMessageId}`);
                return;
            }
        }
        const user = await this.prisma.user.findFirst({
            where: { phone: { endsWith: phone.slice(-10) } },
            select: { id: true, name: true },
        });
        let conversation = await this.prisma.whatsappConversation.findUnique({
            where: { phone },
        });
        if (!conversation) {
            conversation = await this.prisma.whatsappConversation.create({
                data: {
                    phone,
                    customerName: customerName || user?.name || null,
                    userId: user?.id || null,
                    lastMessageAt: new Date(),
                },
            });
        }
        else {
            conversation = await this.prisma.whatsappConversation.update({
                where: { id: conversation.id },
                data: {
                    customerName: conversation.customerName || customerName || user?.name || null,
                    userId: conversation.userId || user?.id || null,
                    lastMessageAt: new Date(),
                },
            });
        }
        await this.prisma.whatsappMessage.create({
            data: {
                conversationId: conversation.id,
                waMessageId: waMessageId || null,
                direction: 'INBOUND',
                senderType: 'CUSTOMER',
                text: text.trim(),
                status: 'RECEIVED',
            },
        });
        const upper = text.trim().toUpperCase();
        if (upper === 'STOP' || upper === 'UNSUBSCRIBE') {
            await this.prisma.whatsappConversation.update({
                where: { id: conversation.id },
                data: { optedOut: true, aiEnabled: false },
            });
            return;
        }
        if (upper === 'START' || upper === 'SUBSCRIBE') {
            await this.prisma.whatsappConversation.update({
                where: { id: conversation.id },
                data: { optedOut: false, aiEnabled: true },
            });
        }
        const globalConfig = await this.getOrCreateConfig();
        if (!globalConfig.aiEnabled || !conversation.aiEnabled || conversation.handoverToHuman || conversation.optedOut) {
            return;
        }
        const history = await this.prisma.whatsappMessage.findMany({
            where: { conversationId: conversation.id },
            orderBy: { createdAt: 'desc' },
            take: 8,
            select: { direction: true, text: true },
        });
        const extractedBudget = this.ai.extractBudgetMax(text) || conversation.budgetMax || undefined;
        const extractedMaterial = this.ai.extractMaterial(text) || conversation.preferredMaterial || undefined;
        const products = await this.catalog.searchProducts({
            query: text,
            budgetMax: extractedBudget,
            material: extractedMaterial,
            limit: globalConfig.maxRecommendations || 3,
        });
        const articles = this.catalog.searchWebsiteArticles(text);
        const aiResult = await this.ai.generateReply({
            customerMessage: text,
            customerName: conversation.customerName,
            preferredLanguage: conversation.preferredLanguage,
            budgetMax: extractedBudget,
            preferredMaterial: extractedMaterial,
            history: history.reverse(),
            products,
            articles,
            customSystemPrompt: globalConfig.systemPrompt,
        });
        const newSlugs = Array.from(new Set([...(conversation.interestedSlugs || []), ...products.map((p) => p.slug)])).slice(-20);
        await this.prisma.whatsappConversation.update({
            where: { id: conversation.id },
            data: {
                preferredLanguage: aiResult.detectedLanguage,
                budgetMax: aiResult.extractedBudgetMax ?? conversation.budgetMax,
                preferredMaterial: aiResult.extractedMaterial ?? conversation.preferredMaterial,
                interestedSlugs: newSlugs,
                ...(aiResult.needsHandover
                    ? { handoverToHuman: true, handoverReason: aiResult.handoverReason || 'Requested human support' }
                    : {}),
                ...(products.length === 0
                    ? { unansweredQueries: [...(conversation.unansweredQueries || []), text.trim()].slice(-10) }
                    : {}),
            },
        });
        if (interactiveReplyId?.startsWith('product:')) {
            const productId = interactiveReplyId.replace('product:', '');
            const product = await this.catalog.getProductById(productId);
            if (product) {
                const priceLine = `Price: ₹${product.price.toLocaleString('en-IN')}${product.mrp > product.price ? ` (MRP ₹${product.mrp.toLocaleString('en-IN')})` : ''}`;
                const cardBody = [
                    `*${product.title}*`,
                    priceLine,
                    product.material ? `Material: ${product.material}` : null,
                    product.category ? `Category: ${product.category}` : null,
                    `Availability: ${product.stock > 0 ? `${product.stock} in stock` : 'Made to order'}`,
                ]
                    .filter(Boolean)
                    .join('\n');
                const cardResult = await this.cloud.sendInteractiveCtaUrl(phone, {
                    imageUrl: product.imageUrl,
                    bodyText: cardBody,
                    footerText: 'Guru Jewellers • BIS Hallmarked',
                    displayText: 'Buy Now',
                    url: product.url,
                });
                await this.prisma.whatsappMessage.create({
                    data: {
                        conversationId: conversation.id,
                        waMessageId: cardResult.waMessageId || null,
                        direction: 'OUTBOUND',
                        senderType: 'AI',
                        text: `${cardBody}\nBuy Now: ${product.url}`,
                        status: cardResult.success ? 'SENT' : 'FAILED',
                        errorMessage: cardResult.error || null,
                        recommendedProductIds: [product.id],
                    },
                });
                return;
            }
        }
        let sendResult;
        if (products.length > 0 && !aiResult.needsHandover) {
            const productsWithImages = products.filter((p) => Boolean(p.imageUrl));
            if (productsWithImages.length >= 2) {
                sendResult = await this.cloud.sendInteractiveCarousel(phone, {
                    bodyText: aiResult.replyText,
                    cards: productsWithImages.map((p) => ({
                        imageUrl: p.imageUrl,
                        bodyText: [
                            `*${p.title}*`,
                            `₹${p.price.toLocaleString('en-IN')}${p.material ? ` • ${p.material}` : ''}`,
                            `${p.stock > 0 ? `${p.stock} in stock` : 'Made to order'}`,
                        ].join('\n'),
                        displayText: 'Buy Now',
                        url: p.url,
                    })),
                });
                if (!sendResult.success) {
                    this.logger.warn(`Carousel failed (${sendResult.error}); falling back to Interactive List`);
                    sendResult = await this.cloud.sendInteractiveList(phone, {
                        headerText: 'Guru Jewellers Collection',
                        bodyText: aiResult.replyText,
                        footerText: 'Tap a product below to view & buy',
                        buttonText: 'View Products',
                        sections: [
                            {
                                title: 'Recommended Jewellery',
                                rows: products.map((p) => ({
                                    id: `product:${p.id}`,
                                    title: p.title,
                                    description: `₹${p.price.toLocaleString('en-IN')}${p.material ? ` • ${p.material}` : ''} • ${p.stock} in stock`,
                                })),
                            },
                        ],
                    });
                }
            }
            else if (products.length === 1) {
                const p = products[0];
                sendResult = await this.cloud.sendInteractiveCtaUrl(phone, {
                    imageUrl: p.imageUrl,
                    bodyText: `${aiResult.replyText}\n\n*${p.title}*\n₹${p.price.toLocaleString('en-IN')}${p.material ? ` • ${p.material}` : ''} • ${p.stock} in stock`,
                    footerText: 'Guru Jewellers • BIS Hallmarked',
                    displayText: 'Buy Now',
                    url: p.url,
                });
            }
            else {
                sendResult = await this.cloud.sendInteractiveList(phone, {
                    headerText: 'Guru Jewellers Collection',
                    bodyText: aiResult.replyText,
                    footerText: 'Tap a product below to view & buy',
                    buttonText: 'View Products',
                    sections: [
                        {
                            title: 'Recommended Jewellery',
                            rows: products.map((p) => ({
                                id: `product:${p.id}`,
                                title: p.title,
                                description: `₹${p.price.toLocaleString('en-IN')}${p.material ? ` • ${p.material}` : ''} • ${p.stock} in stock`,
                            })),
                        },
                    ],
                });
            }
        }
        else {
            sendResult = await this.cloud.sendTextMessage(phone, aiResult.replyText);
        }
        await this.prisma.whatsappMessage.create({
            data: {
                conversationId: conversation.id,
                waMessageId: sendResult.waMessageId || null,
                direction: 'OUTBOUND',
                senderType: 'AI',
                text: aiResult.replyText,
                status: sendResult.success ? 'SENT' : 'FAILED',
                errorMessage: sendResult.error || null,
                recommendedProductIds: products.map((p) => p.id),
                recommendedArticleUrls: articles.map((a) => a.url),
            },
        });
    }
    async listConversations() {
        return this.prisma.whatsappConversation.findMany({
            orderBy: { lastMessageAt: 'desc' },
            include: {
                messages: {
                    orderBy: { createdAt: 'desc' },
                    take: 1,
                },
                _count: {
                    select: { messages: true },
                },
            },
        });
    }
    async getConversationDetail(id) {
        const conv = await this.prisma.whatsappConversation.findUnique({
            where: { id },
            include: {
                messages: {
                    orderBy: { createdAt: 'asc' },
                },
            },
        });
        if (!conv)
            throw new common_1.NotFoundException('Conversation not found');
        return conv;
    }
    async sendManualReply(conversationId, text) {
        const conv = await this.prisma.whatsappConversation.findUnique({ where: { id: conversationId } });
        if (!conv)
            throw new common_1.NotFoundException('Conversation not found');
        const sendResult = await this.cloud.sendTextMessage(conv.phone, text);
        const msg = await this.prisma.whatsappMessage.create({
            data: {
                conversationId: conv.id,
                waMessageId: sendResult.waMessageId || null,
                direction: 'OUTBOUND',
                senderType: 'ADMIN',
                text,
                status: sendResult.success ? 'SENT' : 'FAILED',
                errorMessage: sendResult.error || null,
            },
        });
        await this.prisma.whatsappConversation.update({
            where: { id: conv.id },
            data: { lastMessageAt: new Date() },
        });
        return msg;
    }
    async updateConversationControls(conversationId, data) {
        const conv = await this.prisma.whatsappConversation.findUnique({ where: { id: conversationId } });
        if (!conv)
            throw new common_1.NotFoundException('Conversation not found');
        return this.prisma.whatsappConversation.update({
            where: { id: conversationId },
            data,
        });
    }
};
exports.WhatsappService = WhatsappService;
exports.WhatsappService = WhatsappService = WhatsappService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        whatsapp_cloud_service_1.WhatsappCloudService,
        whatsapp_catalog_service_1.WhatsappCatalogService,
        whatsapp_ai_service_1.WhatsappAiService])
], WhatsappService);
//# sourceMappingURL=whatsapp.service.js.map