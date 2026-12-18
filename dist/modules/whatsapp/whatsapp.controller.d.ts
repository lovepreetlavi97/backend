import { RawBodyRequest } from '@nestjs/common';
import { Request } from 'express';
import { WhatsappCloudService } from './whatsapp-cloud.service';
import { WhatsappService } from './whatsapp.service';
export declare class WhatsappController {
    private readonly whatsappService;
    private readonly cloudService;
    constructor(whatsappService: WhatsappService, cloudService: WhatsappCloudService);
    verifyWebhook(mode?: string, token?: string, challenge?: string): string;
    receiveWebhook(req: RawBodyRequest<Request>, signature: string | undefined, body: any): Promise<{
        received: boolean;
    }>;
    getStatus(): {
        environment: "test" | "production";
        apiVersion: string;
        phoneNumberIdConfigured: boolean;
        accessTokenConfigured: boolean;
        appSecretConfigured: boolean;
        openaiConfigured: boolean;
        connected: boolean;
    };
    getConfig(): Promise<{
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
    updateConfig(body: {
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
    getConversation(id: string): Promise<{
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
    sendReply(id: string, body: {
        text: string;
    }): Promise<{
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
    updateConversation(id: string, body: {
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
