import { describe, it, expect, vi, beforeEach } from 'vitest';
import { WhatsappAiService } from './whatsapp-ai.service';
import { WhatsappCloudService } from './whatsapp-cloud.service';
import { WhatsappService } from './whatsapp.service';

describe('WhatsappAiService', () => {
  const ai = new WhatsappAiService();

  it('detects English, Hindi, and Punjabi', () => {
    expect(ai.detectLanguage('Show me gold rings under 50000')).toBe('en');
    expect(ai.detectLanguage('मुझे सोने की अंगूठी दिखाइए')).toBe('hi');
    expect(ai.detectLanguage('ਮੈਨੂੰ ਸੋਨੇ ਦੀ ਮੁੰਦਰੀ ਚਾਹੀਦੀ ਹੈ')).toBe('pa');
  });

  it('extracts budget and material from customer queries', () => {
    expect(ai.extractBudgetMax('gold necklace under 50k')).toBe(50000);
    expect(ai.extractMaterial('Looking for Diamond earrings')).toBe('Diamond');
  });

  it('triggers human handover when customer asks for an agent', () => {
    expect(ai.shouldHandoverToHuman('I want to talk to human agent')).toContain('human');
  });
});

describe('WhatsappCloudService', () => {
  const cloud = new WhatsappCloudService();

  it('verifies webhook challenge with matching token', () => {
    expect(cloud.verifyWebhookChallenge('subscribe', 'guru_jewellers_verify_token', '12345')).toBe('12345');
    expect(cloud.verifyWebhookChallenge('subscribe', 'wrong_token', '12345')).toBeNull();
  });
});

describe('WhatsappService End-to-End Flow', () => {
  let service: WhatsappService;
  let prismaMock: any;
  let cloudMock: any;
  let catalogMock: any;
  let aiService: WhatsappAiService;

  beforeEach(() => {
    prismaMock = {
      whatsappAiConfig: {
        findUnique: vi.fn().mockResolvedValue({
          key: 'default',
          aiEnabled: true,
          maxRecommendations: 3,
        }),
      },
      whatsappMessage: {
        findUnique: vi.fn().mockResolvedValue(null),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockResolvedValue({ id: 'msg-1' }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      user: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
      whatsappConversation: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({
          id: 'conv-1',
          phone: '919876543210',
          aiEnabled: true,
          handoverToHuman: false,
          optedOut: false,
          interestedSlugs: [],
          unansweredQueries: [],
        }),
        update: vi.fn().mockResolvedValue({ id: 'conv-1' }),
      },
    };

    cloudMock = {
      sendTextMessage: vi.fn().mockResolvedValue({ success: true, waMessageId: 'wamid.out.1' }),
      sendInteractiveList: vi.fn().mockResolvedValue({ success: true, waMessageId: 'wamid.out.1' }),
      sendInteractiveCtaUrl: vi.fn().mockResolvedValue({ success: true, waMessageId: 'wamid.out.2' }),
      sendInteractiveCarousel: vi.fn().mockResolvedValue({ success: true, waMessageId: 'wamid.out.3' }),
    };

    catalogMock = {
      searchProducts: vi.fn().mockResolvedValue([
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
      searchWebsiteArticles: vi.fn().mockReturnValue([
        {
          title: 'Guru Jewellers Heritage & Craftsmanship Since 1997',
          summary: 'BIS Hallmarked gold',
          url: 'https://gurujewellers.in/about',
        },
      ]),
    };

    aiService = new WhatsappAiService();
    service = new WhatsappService(prismaMock, cloudMock, catalogMock, aiService);
  });

  it('processes incoming webhook, searches products & articles, sends reply, and logs recommendations', async () => {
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

    expect(catalogMock.searchProducts).toHaveBeenCalledWith(
      expect.objectContaining({ budgetMax: 50000, material: 'Gold', limit: 3 }),
    );
    expect(cloudMock.sendInteractiveCtaUrl).toHaveBeenCalledWith(
      '919876543210',
      expect.objectContaining({
        displayText: 'Buy Now',
      }),
    );
    expect(prismaMock.whatsappMessage.create).toHaveBeenCalledTimes(2);
  });
});

