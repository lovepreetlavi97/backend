import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { getEnvConfig } from '../../config/env.config';
import { PrismaService } from '../prisma/prisma.service';
import { WhatsappCloudService } from './whatsapp-cloud.service';
import { WhatsappCatalogService } from './whatsapp-catalog.service';
import { WhatsappAiService } from './whatsapp-ai.service';

@Injectable()
export class WhatsappService {
  private readonly logger = new Logger(WhatsappService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cloud: WhatsappCloudService,
    private readonly catalog: WhatsappCatalogService,
    private readonly ai: WhatsappAiService,
  ) { }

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

  async updateConfig(data: {
    aiEnabled?: boolean;
    systemPrompt?: string;
    welcomeMessage?: string;
    handoverMessage?: string;
    maxRecommendations?: number;
  }) {
    await this.getOrCreateConfig();
    return this.prisma.whatsappAiConfig.update({
      where: { key: 'default' },
      data,
    });
  }

  async handleWebhookPayload(body: any) {
    const entries = body?.entry || [];
    for (const entry of entries) {
      for (const change of entry?.changes || []) {
        const value = change?.value;
        if (!value) continue;

        // 1. Handle delivery / read / failed status updates
        if (Array.isArray(value.statuses)) {
          for (const st of value.statuses) {
            await this.handleStatusUpdate(st);
          }
        }

        // 2. Handle incoming customer messages
        if (Array.isArray(value.messages)) {
          const contacts = value.contacts || [];
          for (const msg of value.messages) {
            const contact = contacts.find((c: any) => c.wa_id === msg.from);
            const customerName = contact?.profile?.name || undefined;
            await this.handleIncomingMessage(msg, customerName);
          }
        }
      }
    }
    return { received: true };
  }

  private async handleStatusUpdate(st: any) {
    const waMessageId = st?.id;
    const rawStatus = (st?.status || '').toUpperCase();
    if (!waMessageId || !rawStatus) return;

    const statusMap: Record<string, string> = {
      SENT: 'SENT',
      DELIVERED: 'DELIVERED',
      READ: 'READ',
      FAILED: 'FAILED',
    };
    const mapped = statusMap[rawStatus];
    if (!mapped) return;

    const errorMessage =
      mapped === 'FAILED'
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

  async handleIncomingMessage(msg: any, customerName?: string) {
    const waMessageId: string | undefined = msg?.id;
    const phone: string | undefined = msg?.from;
    const interactiveReplyId: string | undefined =
      msg?.interactive?.list_reply?.id || msg?.interactive?.button_reply?.id;
    const text: string =
      msg?.text?.body ||
      msg?.button?.text ||
      msg?.interactive?.list_reply?.title ||
      msg?.interactive?.button_reply?.title ||
      '';

    if (!phone || !text.trim()) return;

    // Duplicate webhook protection
    if (waMessageId) {
      const existing = await this.prisma.whatsappMessage.findUnique({
        where: { waMessageId },
      });
      if (existing) {
        this.logger.debug(`Duplicate webhook ignored for waMessageId=${waMessageId}`);
        return;
      }
    }

    // Match existing User by phone if present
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
    } else {
      conversation = await this.prisma.whatsappConversation.update({
        where: { id: conversation.id },
        data: {
          customerName: conversation.customerName || customerName || user?.name || null,
          userId: conversation.userId || user?.id || null,
          lastMessageAt: new Date(),
        },
      });
    }

    // Save inbound message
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

    // Respect customer opt-out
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

    // Fetch recent history for context
    const history = await this.prisma.whatsappMessage.findMany({
      where: { conversationId: conversation.id },
      orderBy: { createdAt: 'desc' },
      take: 8,
      select: { direction: true, text: true },
    });

    const extractedBudget = this.ai.extractBudgetMax(text) || conversation.budgetMax || undefined;
    const extractedMaterial = this.ai.extractMaterial(text) || conversation.preferredMaterial || undefined;

    const isPureGreeting =
      /^(hi|hello|hey|hii+|namaste|sat\s*sri\s*akal|good\s*(morning|afternoon|evening))[\s!.,?]*$/i.test(
        text.trim(),
      );

    let products = isPureGreeting
      ? []
      : await this.catalog.searchProducts({
          query: text,
          budgetMax: extractedBudget,
          material: extractedMaterial,
          limit: globalConfig.maxRecommendations || 3,
        });
    if (!isPureGreeting && products.length === 0 && (extractedMaterial || extractedBudget)) {
      products = await this.catalog.searchProducts({
        query: text,
        limit: globalConfig.maxRecommendations || 3,
      });
    }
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

    // Update conversation intelligence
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

    // Handle interactive product selection from WhatsApp List
    if (interactiveReplyId?.startsWith('product:')) {
      const productId = interactiveReplyId.replace('product:', '');
      const product = await this.catalog.getProductById(productId);
      if (product) {
        const priceLine = `Price: ₹${product.price.toLocaleString('en-IN')}${
          product.mrp > product.price ? ` (MRP ₹${product.mrp.toLocaleString('en-IN')})` : ''
        }`;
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

    // Send outbound WhatsApp message: try horizontal swipeable Carousel first, fall back to individual Product Image Cards
    let sendResult;
    if (products.length > 0 && !aiResult.needsHandover) {
      const topProducts = products.slice(0, 3);
      const uploadedMedia = await Promise.all(
        topProducts.map(async (p) => ({
          product: p,
          imageId: p.imageUrl ? await this.cloud.uploadImageMedia(p.imageUrl) : null,
        })),
      );

      const carouselCards = uploadedMedia.filter((item) => Boolean(item.imageId));
      let carouselSent = false;
      if (carouselCards.length >= 2) {
        sendResult = await this.cloud.sendInteractiveCarousel(phone, {
          bodyText: aiResult.replyText,
          cards: carouselCards.map(({ product: p, imageId }) => ({
            imageId: imageId!,
            bodyText: [
              `*${p.title.trim()}*`,
              `Price: ₹${p.price.toLocaleString('en-IN')}`,
              `${p.material ? `${p.material} • ` : ''}${p.stock > 0 ? `${p.stock} in stock` : 'Made to order'}`,
            ].join('\n'),
            displayText: 'Buy Now',
            url: p.url,
          })),
        });
        carouselSent = sendResult.success;
        if (!carouselSent) {
          this.logger.warn(`Carousel failed (${sendResult.error}); falling back to individual cards`);
        }
      }

      if (!carouselSent) {
        sendResult = await this.cloud.sendTextMessage(phone, aiResult.replyText);
        for (const { product: p, imageId } of uploadedMedia) {
          const cardPayload = {
            bodyText: [
              `*${p.title.trim()}*`,
              `Price: ₹${p.price.toLocaleString('en-IN')}`,
              p.material ? `Material: ${p.material}` : null,
              `Stock: ${p.stock > 0 ? `${p.stock} in stock` : 'Made to order'}`,
            ]
              .filter(Boolean)
              .join('\n'),
            footerText: 'Guru Jewellers • BIS Hallmarked',
            displayText: 'Buy Now',
            url: p.url,
          };
          const cardRes = await this.cloud.sendInteractiveCtaUrl(phone, {
            ...(imageId ? { imageId } : {}),
            ...cardPayload,
          });
          if (!cardRes.success && imageId) {
            await this.cloud.sendInteractiveCtaUrl(phone, cardPayload);
          }
        }
      }
    } else {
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

  async getConversationDetail(id: string) {
    const conv = await this.prisma.whatsappConversation.findUnique({
      where: { id },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    if (!conv) throw new NotFoundException('Conversation not found');
    return conv;
  }

  async sendManualReply(conversationId: string, text: string) {
    const conv = await this.prisma.whatsappConversation.findUnique({ where: { id: conversationId } });
    if (!conv) throw new NotFoundException('Conversation not found');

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

  async updateConversationControls(
    conversationId: string,
    data: { aiEnabled?: boolean; handoverToHuman?: boolean; handoverReason?: string },
  ) {
    const conv = await this.prisma.whatsappConversation.findUnique({ where: { id: conversationId } });
    if (!conv) throw new NotFoundException('Conversation not found');

    return this.prisma.whatsappConversation.update({
      where: { id: conversationId },
      data,
    });
  }
}

