export interface AppEnvConfig {
    port: number;
    nodeEnv: string;
    backendUrl: string;
    databaseUrl: string;
    redisHost: string;
    redisPort: number;
    jwtSecret: string;
    razorpayKeyId: string;
    razorpayKeySecret: string;
    awsBucket: string;
    awsRegion: string;
    allowedOrigins: string[];
    websiteUrl: string;
    openaiApiKey: string;
    openaiModel: string;
    whatsappEnv: 'test' | 'production';
    whatsappApiVersion: string;
    whatsappPhoneNumberId: string;
    whatsappAccessToken: string;
    whatsappVerifyToken: string;
    whatsappAppSecret: string;
}
export declare const getEnvConfig: () => AppEnvConfig;
