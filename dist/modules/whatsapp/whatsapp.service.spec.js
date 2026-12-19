"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const whatsapp_ai_service_1 = require("./whatsapp-ai.service");
const whatsapp_cloud_service_1 = require("./whatsapp-cloud.service");
const whatsapp_service_1 = require("./whatsapp.service");
(0, vitest_1.describe)('WhatsappAiService', () => {
    const ai = new whatsapp_ai_service_1.WhatsappAiService();
    (0, vitest_1.it)('detects English, Hindi, and Punjabi', () => {
        (0, vitest_1.expect)(ai.detectLanguage('Show me gold rings under 50000')).toBe('en');
        (0, vitest_1.expect)(ai.detectLanguage('मुझे सोने की अंगूठी दिखाइए')).toBe('hi');
        (0, vitest_1.expect)(ai.detectLanguage('ਮੈਨੂੰ ਸੋਨੇ ਦੀ ਮੁੰਦਰੀ ਚਾਹੀਦੀ ਹੈ')).toBe('pa');
    });
    (0, vitest_1.it)('extracts budget and material from customer queries', () => {
        (0, vitest_1.expect)(ai.extractBudgetMax('gold necklace under 50k')).toBe(50000);
        (0, vitest_1.expect)(ai.extractMaterial('Looking for Diamond earrings')).toBe('Diamond');
    });
    (0, vitest_1.it)('triggers human handover when customer asks for an agent', () => {
        (0, vitest_1.expect)(ai.shouldHandoverToHuman('I want to talk to human agent')).toContain('human');
    });
});
(0, vitest_1.describe)('WhatsappCloudService', () => {
    const cloud = new whatsapp_cloud_service_1.WhatsappCloudService();
    (0, vitest_1.it)('verifies webhook challenge with matching token', () => {
        (0, vitest_1.expect)(cloud.verifyWebhookChallenge('subscribe', 'guru_jewellers_verify_token', '12345')).toBe('12345');
        (0, vitest_1.expect)(cloud.verifyWebhookChallenge('subscribe', 'wrong_token', '12345')).toBeNull();
    });
});
(0, vitest_1.describe)('WhatsappService End-to-End Flow', () => {
    let service;
    let prismaMock;
    let cloudMock;
    let catalogMock;
    let aiService;
    (0, vitest_1.beforeEach)(() => {
        prismaMock = {
            whatsappAiConfig: {
                findUnique: vitest_1.vi.fn().mockResolvedValue({
                    key: 'default',
                    aiEnabled: true,
                    maxRecommendations: 3,
                }),
            },
            whatsappMessage: {
                findUnique: vitest_1.vi.fn().mockResolvedValue(null),
                findMany: vitest_1.vi.fn().mockResolvedValue([]),
                create: vitest_1.vi.fn().mockResolvedValue({ id: 'msg-1' }),
                updateMany: vitest_1.vi.fn().mockResolvedValue({ count: 1 }),
            },
            user: {
                findFirst: vitest_1.vi.fn().mockResolvedValue(null),
            },
            whatsappConversation: {
                findUnique: vitest_1.vi.fn().mockResolvedValue(null),
                create: vitest_1.vi.fn().mockResolvedValue({
                    id: 'conv-1',
                    phone: '919876543210',
                    aiEnabled: true,
                    handoverToHuman: false,
                    optedOut: false,
                    interestedSlugs: [],
                    unansweredQueries: [],
                }),
                update: vitest_1.vi.fn().mockResolvedValue({ id: 'conv-1' }),
            },
        };
        cloudMock = {
            sendTextMessage: vitest_1.vi.fn().mockResolvedValue({ success: true, waMessageId: 'wamid.out.1' }),
            sendInteractiveList: vitest_1.vi.fn().mockResolvedValue({ success: true, waMessageId: 'wamid.out.1' }),
            sendInteractiveCtaUrl: vitest_1.vi.fn().mockResolvedValue({ success: true, waMessageId: 'wamid.out.2' }),
            sendInteractiveCarousel: vitest_1.vi.fn().mockResolvedValue({ success: true, waMessageId: 'wamid.out.3' }),
        };
        catalogMock = {
            searchProducts: vitest_1.vi.fn().mockResolvedValue([
                {
                    id: 'prod-1',
                    title: '22K Gold Solitaire Ring',
                    slug: '22k-gold-solitaire-ring',
                    price: 45000,
                    mrp: 48000,
                    stock: 4,
                    url: 'https://gurujewellers.in/product/22k-gold-solitaire-ring',
                },
            ]),
            searchWebsiteArticles: vitest_1.vi.fn().mockReturnValue([
                {
                    title: 'Guru Jewellers Heritage & Craftsmanship Since 1997',
                    summary: 'BIS Hallmarked gold',
                    url: 'https://gurujewellers.in/about',
                },
            ]),
        };
        aiService = new whatsapp_ai_service_1.WhatsappAiService();
        service = new whatsapp_service_1.WhatsappService(prismaMock, cloudMock, catalogMock, aiService);
    });
    (0, vitest_1.it)('processes incoming webhook, searches products & articles, sends reply, and logs recommendations', async () => {
        await service.handleWebhookPayload({
            entry: [
                {
                    changes: [
                        {
                            value: {
                                contacts: [{ wa_id: '919876543210', profile: { name: 'Aarav' } }],
                                messages: [
                                    {
                                        id: 'wamid.in.1',
                                        from: '919876543210',
                                        text: { body: 'Show me gold rings under 50k' },
                                    },
                                ],
                            },
                        },
                    ],
                },
            ],
        });
        (0, vitest_1.expect)(catalogMock.searchProducts).toHaveBeenCalledWith(vitest_1.expect.objectContaining({ budgetMax: 50000, material: 'Gold', limit: 3 }));
        (0, vitest_1.expect)(cloudMock.sendInteractiveCtaUrl).toHaveBeenCalledWith('919876543210', vitest_1.expect.objectContaining({
            displayText: 'Buy Now',
        }));
        (0, vitest_1.expect)(prismaMock.whatsappMessage.create).toHaveBeenCalledTimes(2);
    });
});
//# sourceMappingURL=whatsapp.service.spec.js.map