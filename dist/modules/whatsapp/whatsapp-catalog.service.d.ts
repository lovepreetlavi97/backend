import { PrismaService } from '../prisma/prisma.service';
export interface RecommendedProduct {
    id: string;
    title: string;
    slug: string;
    price: number;
    mrp: number;
    stock: number;
    material?: string;
    category?: string;
    imageUrl?: string;
    url: string;
}
export interface RecommendedArticle {
    title: string;
    summary: string;
    url: string;
}
export declare class WhatsappCatalogService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    searchProducts(params: {
        query?: string;
        budgetMax?: number;
        budgetMin?: number;
        material?: string;
        limit?: number;
    }): Promise<RecommendedProduct[]>;
    getProductById(id: string): Promise<RecommendedProduct | null>;
    private mapProduct;
    searchWebsiteArticles(query: string): RecommendedArticle[];
}
