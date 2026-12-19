export interface WhatsAppSendResult {
    success: boolean;
    waMessageId?: string;
    error?: string;
}
export declare class WhatsappCloudService {
    private readonly logger;
    getConnectionStatus(): {
        environment: "test" | "production";
        apiVersion: string;
        phoneNumberIdConfigured: boolean;
        accessTokenConfigured: boolean;
        appSecretConfigured: boolean;
        openaiConfigured: boolean;
        connected: boolean;
    };
    verifyWebhookChallenge(mode?: string, token?: string, challenge?: string): string | null;
    verifySignature(rawBody: Buffer | string | undefined, signatureHeader?: string): boolean;
    sendTextMessage(to: string, text: string, retries?: number): Promise<WhatsAppSendResult>;
    sendInteractiveList(to: string, params: {
        headerText?: string;
        bodyText: string;
        footerText?: string;
        buttonText: string;
        sections: Array<{
            title: string;
            rows: Array<{
                id: string;
                title: string;
                description?: string;
            }>;
        }>;
    }, retries?: number): Promise<WhatsAppSendResult>;
    sendInteractiveCtaUrl(to: string, params: {
        imageUrl?: string;
        imageId?: string;
        bodyText: string;
        footerText?: string;
        displayText: string;
        url: string;
    }, retries?: number): Promise<WhatsAppSendResult>;
    sendInteractiveCarousel(to: string, params: {
        bodyText: string;
        cards: Array<{
            imageId?: string;
            imageUrl?: string;
            bodyText: string;
            displayText: string;
            url: string;
        }>;
    }, retries?: number): Promise<WhatsAppSendResult>;
    uploadImageMedia(imageUrl: string): Promise<string | null>;
    private sendPayload;
}
