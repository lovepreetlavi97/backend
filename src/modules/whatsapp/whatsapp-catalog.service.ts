import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { getEnvConfig } from '../../config/env.config';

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

@Injectable()
export class WhatsappCatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async searchProducts(params: {
    query?: string;
    budgetMax?: number;
    budgetMin?: number;
    material?: string;
    limit?: number;
  }): Promise<RecommendedProduct[]> {
    const cfg = getEnvConfig();
    const limit = Math.min(params.limit || 3, 3);
    const terms = (params.query || '')
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length > 2 && !['for', 'the', 'and', 'with', 'under', 'above', 'gold', 'show', 'want', 'need'].includes(t));

    const where: any = {
      isPublished: true,
      isDeleted: false,
      stockQuantity: { gt: 0 },
    };

    if (params.budgetMax) {
      where.discountedPrice = { ...(where.discountedPrice || {}), lte: params.budgetMax };
    }
    if (params.budgetMin) {
      where.discountedPrice = { ...(where.discountedPrice || {}), gte: params.budgetMin };
    }
    if (params.material) {
      where.metal = {
        name: { contains: params.material, mode: 'insensitive' },
      };
    }
    if (terms.length > 0) {
      where.OR = terms.flatMap((term) => [
        { title: { contains: term, mode: 'insensitive' } },
        { description: { contains: term, mode: 'insensitive' } },
        { category: { name: { contains: term, mode: 'insensitive' } } },
        { subcategory: { name: { contains: term, mode: 'insensitive' } } },
      ]);
    }

    const products = await this.prisma.product.findMany({
      where,
      take: limit,
      orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
      include: {
        category: { select: { name: true } },
        metal: { select: { name: true } },
      },
    });

    return products.map((p: any) => this.mapProduct(p, cfg.websiteUrl));
  }

  async getProductById(id: string): Promise<RecommendedProduct | null> {
    const cfg = getEnvConfig();
    const p = await this.prisma.product.findFirst({
      where: { id, isPublished: true, isDeleted: false },
      include: {
        category: { select: { name: true } },
        metal: { select: { name: true } },
      },
    });
    return p ? this.mapProduct(p, cfg.websiteUrl) : null;
  }

  private mapProduct(p: any, websiteUrl: string): RecommendedProduct {
    const firstImage = Array.isArray(p.images) && p.images.length > 0 ? p.images[0] : undefined;
    return {
      id: p.id,
      title: p.title,
      slug: p.slug,
      price: Number(p.discountedPrice || p.actualPrice || 0),
      mrp: Number(p.actualPrice || p.discountedPrice || 0),
      stock: Number(p.stockQuantity || 0),
      material: p.metal?.name,
      category: p.category?.name,
      imageUrl: typeof firstImage === 'string' ? firstImage : firstImage?.url,
      url: `${websiteUrl}/product/${p.slug}`,
    };
  }

  searchWebsiteArticles(query: string): RecommendedArticle[] {
    const cfg = getEnvConfig();
    const q = (query || '').toLowerCase();

    const knowledgePages: Array<RecommendedArticle & { keywords: string[] }> = [
      {
        title: 'Guru Jewellers Heritage & Craftsmanship Since 1997',
        summary: 'Learn about our BIS hallmarked gold, certified diamonds, and family legacy since 1997.',
        url: `${cfg.websiteUrl}/about`,
        keywords: ['about', 'heritage', '1997', 'hallmark', 'purity', 'trust', 'certified', 'history', 'guru'],
      },
      {
        title: '11+1 Gold Kitty Savings Plan',
        summary: 'Save monthly with Guru Jewellers 11+1 Kitty Plan and enjoy bonus benefits on your jewellery purchase.',
        url: `${cfg.websiteUrl}/kitty-plans`,
        keywords: ['kitty', 'saving', 'plan', 'installment', 'monthly', '11+1', 'scheme'],
      },
      {
        title: 'Bespoke & Made-to-Order Custom Jewellery',
        summary: 'Design custom bridal, gold, or diamond jewellery tailored to your vision with our master karigars.',
        url: `${cfg.websiteUrl}/custom-design`,
        keywords: ['custom', 'bespoke', 'made to order', 'design', 'bridal', 'wedding', 'personalize'],
      },
      {
        title: 'Explore All Jewellery Categories',
        summary: 'Browse gold rings, earrings, necklaces, silver anklets, bridal sets, and diamond collections.',
        url: `${cfg.websiteUrl}/categories`,
        keywords: ['category', 'categories', 'guide', 'choose', 'ring', 'earring', 'necklace', 'silver', 'bridal', 'diamond'],
      },
      {
        title: 'Contact Guru Jewellers & Atelier',
        summary: 'Visit our showroom or reach our jewellery specialists for care tips, sizing, and private appointments.',
        url: `${cfg.websiteUrl}/contact`,
        keywords: ['contact', 'care', 'tips', 'store', 'address', 'appointment', 'support', 'help'],
      },
    ];

    const matched = knowledgePages.filter((page) =>
      page.keywords.some((kw) => q.includes(kw)),
    );

    return (matched.length > 0 ? matched : knowledgePages.slice(0, 2)).slice(0, 2).map(({ title, summary, url }) => ({
      title,
      summary,
      url,
    }));
  }
}

