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
        aiEnabled: boolean;
        systemPrompt: string | null;
        welcomeMessage: string | null;
        handoverMessage: string | null;
        maxRecommendations: number;
        updatedAt: Date;
        createdAt: Date;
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
        aiEnabled: boolean;
        systemPrompt: string | null;
        welcomeMessage: string | null;
        handoverMessage: string | null;
        maxRecommendations: number;
        updatedAt: Date;
        createdAt: Date;
    }>;
    handleWebhookPayload(body: any): Promise<{
        received: boolean;
    }>;
    private handleStatusUpdate;
    handleIncomingMessage(msg: any, customerName?: string): Promise<void>;
    listConversations(): Promise<({
        messages: {
            id: string;
            updatedAt: Date;
            createdAt: Date;
            metadata: import("@prisma/client/runtime/library").JsonValue | null;
            conversationId: string;
            waMessageId: string | null;
            direction: string;
            senderType: string;
            text: string;
            status: string;
            errorMessage: string | null;
            recommendedProductIds: string[];
            recommendedArticleUrls: string[];
        }[];
        _count: {
            messages: number;
        };
    } & {
        id: string;
        aiEnabled: boolean;
        updatedAt: Date;
        createdAt: Date;
        phone: string;
        customerName: string | null;
        userId: string | null;
        preferredLanguage: string;
        budgetMin: number | null;
        budgetMax: number | null;
        preferredMaterial: string | null;
        preferredCategory: string | null;
        interestedSlugs: string[];
        unansweredQueries: string[];
        handoverToHuman: boolean;
        handoverReason: string | null;
        optedOut: boolean;
        lastMessageAt: Date;
        metadata: import("@prisma/client/runtime/library").JsonValue | null;
    })[]>;
    getConversationDetail(id: string): Promise<{
        messages: {
            id: string;
            updatedAt: Date;
            createdAt: Date;
            metadata: import("@prisma/client/runtime/library").JsonValue | null;
            conversationId: string;
            waMessageId: string | null;
            direction: string;
            senderType: string;
            text: string;
            status: string;
            errorMessage: string | null;
            recommendedProductIds: string[];
            recommendedArticleUrls: string[];
        }[];
    } & {
        id: string;
        aiEnabled: boolean;
        updatedAt: Date;
        createdAt: Date;
        phone: string;
        customerName: string | null;
        userId: string | null;
        preferredLanguage: string;
        budgetMin: number | null;
        budgetMax: number | null;
        preferredMaterial: string | null;
        preferredCategory: string | null;
        interestedSlugs: string[];
        unansweredQueries: string[];
        handoverToHuman: boolean;
        handoverReason: string | null;
        optedOut: boolean;
        lastMessageAt: Date;
        metadata: import("@prisma/client/runtime/library").JsonValue | null;
    }>;
    sendManualReply(conversationId: string, text: string): Promise<{
        id: string;
        updatedAt: Date;
        createdAt: Date;
        metadata: import("@prisma/client/runtime/library").JsonValue | null;
        conversationId: string;
        waMessageId: string | null;
        direction: string;
        senderType: string;
        text: string;
        status: string;
        errorMessage: string | null;
        recommendedProductIds: string[];
        recommendedArticleUrls: string[];
    }>;
    updateConversationControls(conversationId: string, data: {
        aiEnabled?: boolean;
        handoverToHuman?: boolean;
        handoverReason?: string;
    }): Promise<{
        id: string;
        aiEnabled: boolean;
        updatedAt: Date;
        createdAt: Date;
        phone: string;
        customerName: string | null;
        userId: string | null;
        preferredLanguage: string;
        budgetMin: number | null;
        budgetMax: number | null;
        preferredMaterial: string | null;
        preferredCategory: string | null;
        interestedSlugs: string[];
        unansweredQueries: string[];
        handoverToHuman: boolean;
        handoverReason: string | null;
        optedOut: boolean;
        lastMessageAt: Date;
        metadata: import("@prisma/client/runtime/library").JsonValue | null;
    }>;
}
