import { RecommendedArticle, RecommendedProduct } from './whatsapp-catalog.service';
export interface AiReplyInput {
    customerMessage: string;
    customerName?: string | null;
    preferredLanguage?: string;
    budgetMax?: number | null;
    preferredMaterial?: string | null;
    history: Array<{
        direction: string;
        text: string;
    }>;
    products: RecommendedProduct[];
    articles: RecommendedArticle[];
    customSystemPrompt?: string | null;
}
export interface AiReplyOutput {
    replyText: string;
    detectedLanguage: 'en' | 'hi' | 'pa';
    needsHandover: boolean;
    handoverReason?: string;
    extractedBudgetMax?: number;
    extractedMaterial?: string;
}
export declare class WhatsappAiService {
    private readonly logger;
    detectLanguage(text: string): 'en' | 'hi' | 'pa';
    extractBudgetMax(text: string): number | undefined;
    extractMaterial(text: string): string | undefined;
    shouldHandoverToHuman(text: string): string | undefined;
    generateReply(input: AiReplyInput): Promise<AiReplyOutput>;
    private buildFallbackReply;
}
