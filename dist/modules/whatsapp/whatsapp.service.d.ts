import { PrismaService } from '../prisma/prisma.service';
import { WhatsappCloudService } from './whatsapp-cloud.service';
import { WhatsappCatalogService } from './whatsapp-catalog.service';
import { WhatsappAiService } from './whatsapp-ai.service';
export declare class WhatsappService {
    private readonly prisma;
    private readonly cloud;
    private readonly catalog;
    private readonly ai;
    private readonly logger;
    constructor(prisma: PrismaService, cloud: WhatsappCloudService, catalog: WhatsappCatalogService, ai: WhatsappAiService);
    getOrCreateConfig(): Promise<{
        id: string;
        key: string;
        createdAt: Date;
        updatedAt: Date;
        aiEnabled: boolean;
        systemPrompt: string | null;
        welcomeMessage: string | null;
        handoverMessage: string | null;
        maxRecommendations: number;
    }>;
    updateConfig(data: {
        aiEnabled?: boolean;
        systemPrompt?: string;
        welcomeMessage?: string;
        handoverMessage?: string;
        maxRecommendations?: number;
    }): Promise<{
        id: string;
        key: string;
        createdAt: Date;
        updatedAt: Date;
        aiEnabled: boolean;
        systemPrompt: string | null;
        welcomeMessage: string | null;
        handoverMessage: string | null;
        maxRecommendations: number;
    }>;
    handleWebhookPayload(body: any): Promise<{
        received: boolean;
    }>;
    private handleStatusUpdate;
    handleIncomingMessage(msg: any, customerName?: string): Promise<void>;
    listConversations(): Promise<({
        _count: {
            messages: number;
        };
        messages: {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            status: string;
            metadata: import("@prisma/client/runtime/library").JsonValue | null;
            direction: string;
            text: string;
            waMessageId: string | null;
            senderType: string;
            errorMessage: string | null;
            recommendedProductIds: string[];
            recommendedArticleUrls: string[];
            conversationId: string;
        }[];
    } & {
        id: string;
        phone: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string | null;
        metadata: import("@prisma/client/runtime/library").JsonValue | null;
        handoverReason: string | null;
        aiEnabled: boolean;
        customerName: string | null;
        preferredLanguage: string;
        budgetMin: number | null;
        budgetMax: number | null;
        preferredMaterial: string | null;
        preferredCategory: string | null;
        interestedSlugs: string[];
        unansweredQueries: string[];
        handoverToHuman: boolean;
        optedOut: boolean;
        lastMessageAt: Date;
    })[]>;
    getConversationDetail(id: string): Promise<{
        messages: {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            status: string;
            metadata: import("@prisma/client/runtime/library").JsonValue | null;
            direction: string;
            text: string;
            waMessageId: string | null;
            senderType: string;
            errorMessage: string | null;
            recommendedProductIds: string[];
            recommendedArticleUrls: string[];
            conversationId: string;
        }[];
    } & {
        id: string;
        phone: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string | null;
        metadata: import("@prisma/client/runtime/library").JsonValue | null;
        handoverReason: string | null;
        aiEnabled: boolean;
        customerName: string | null;
        preferredLanguage: string;
        budgetMin: number | null;
        budgetMax: number | null;
        preferredMaterial: string | null;
        preferredCategory: string | null;
        interestedSlugs: string[];
        unansweredQueries: string[];
        handoverToHuman: boolean;
        optedOut: boolean;
        lastMessageAt: Date;
    }>;
    sendManualReply(conversationId: string, text: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        status: string;
        metadata: import("@prisma/client/runtime/library").JsonValue | null;
        direction: string;
        text: string;
        waMessageId: string | null;
        senderType: string;
        errorMessage: string | null;
        recommendedProductIds: string[];
        recommendedArticleUrls: string[];
        conversationId: string;
    }>;
    updateConversationControls(conversationId: string, data: {
        aiEnabled?: boolean;
        handoverToHuman?: boolean;
        handoverReason?: string;
    }): Promise<{
        id: string;
        phone: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string | null;
        metadata: import("@prisma/client/runtime/library").JsonValue | null;
        handoverReason: string | null;
        aiEnabled: boolean;
        customerName: string | null;
        preferredLanguage: string;
        budgetMin: number | null;
        budgetMax: number | null;
        preferredMaterial: string | null;
        preferredCategory: string | null;
        interestedSlugs: string[];
        unansweredQueries: string[];
        handoverToHuman: boolean;
        optedOut: boolean;
        lastMessageAt: Date;
    }>;
}
