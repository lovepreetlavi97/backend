import { RawBodyRequest } from '@nestjs/common';
import { Request, Response } from 'express';
import { WhatsappCloudService } from './whatsapp-cloud.service';
import { WhatsappService } from './whatsapp.service';
export declare class WhatsappController {
    private readonly whatsappService;
    private readonly cloudService;
    constructor(whatsappService: WhatsappService, cloudService: WhatsappCloudService);
    mediaProxy(imageUrl: string, res: Response): Promise<Response<any, Record<string, any>>>;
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
        createdAt: Date;
        updatedAt: Date;
        aiEnabled: boolean;
        systemPrompt: string | null;
        welcomeMessage: string | null;
        handoverMessage: string | null;
        maxRecommendations: number;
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
        createdAt: Date;
        updatedAt: Date;
        aiEnabled: boolean;
        systemPrompt: string | null;
        welcomeMessage: string | null;
        handoverMessage: string | null;
        maxRecommendations: number;
    }>;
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
    getConversation(id: string): Promise<{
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
    sendReply(id: string, body: {
        text: string;
    }): Promise<{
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
    updateConversation(id: string, body: {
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
