"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WhatsappCatalogService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
const env_config_1 = require("../../config/env.config");
let WhatsappCatalogService = class WhatsappCatalogService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async searchProducts(params) {
        const cfg = (0, env_config_1.getEnvConfig)();
        const limit = Math.min(params.limit || 3, 3);
        const terms = (params.query || '')
            .toLowerCase()
            .split(/\s+/)
            .filter((t) => t.length > 2 &&
            ![
                'for',
                'the',
                'and',
                'with',
                'under',
                'above',
                'gold',
                'show',
                'want',
                'need',
                'designs',
                'design',
                'desings',
                'send',
                'hello',
                'give',
                'all',
                'product',
                'products',
                'item',
                'items',
                'jewellery',
                'jewelry',
            ].includes(t))
            .map((t) => (t.endsWith('s') && t.length > 4 ? t.slice(0, -1) : t));
        const where = {
            isPublished: true,
            isDeleted: false,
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
                metal: { select: { name: true, ratePerGram: true } },
                priceRule: true,
            },
        });
        return products.map((p) => this.mapProduct(p, cfg.websiteUrl));
    }
    async getProductById(id) {
        const cfg = (0, env_config_1.getEnvConfig)();
        const p = await this.prisma.product.findFirst({
            where: { id, isPublished: true, isDeleted: false },
            include: {
                category: { select: { name: true } },
                metal: { select: { name: true, ratePerGram: true } },
                priceRule: true,
            },
        });
        return p ? this.mapProduct(p, cfg.websiteUrl) : null;
    }
    mapProduct(p, websiteUrl) {
        const firstImage = Array.isArray(p.images) && p.images.length > 0 ? p.images[0] : undefined;
        let price = Number(p.discountedPrice || p.actualPrice || 0);
        let mrp = Number(p.actualPrice || p.discountedPrice || 0);
        if (!p.isPriceFixed || price <= 0) {
            const rate = Number(p.metal?.ratePerGram || 0);
            const weight = Number(p.netGoldWeight || p.weightGrams || 0);
            if (rate > 0 && weight > 0) {
                const baseMetal = weight * rate;
                const makingPerGram = Number(p.priceRule?.makingChargePerGram || 0);
                const makingPercent = Number(p.priceRule?.makingChargePercent || 0);
                const wastagePct = Number(p.wastagePercent || 0);
                const making = makingPerGram * weight + (baseMetal * makingPercent) / 100;
                const wastage = (baseMetal * wastagePct) / 100;
                const subtotal = baseMetal + making + wastage;
                const gst = p.isGstApplicable !== false ? subtotal * (Number(p.gstPercentage || 3) / 100) : 0;
                price = Math.round(subtotal + gst);
                mrp = price;
            }
        }
        const rawImage = typeof firstImage === 'string' ? firstImage : firstImage?.url;
        let imageUrl;
        if (rawImage && typeof rawImage === 'string') {
            const trimmed = rawImage.trim();
            if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
                imageUrl = encodeURI(trimmed);
            }
            else if (trimmed.length > 0) {
                const base = websiteUrl.replace(/\/+$/, '');
                const path = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
                imageUrl = encodeURI(`${base}${path}`);
            }
        }
        return {
            id: p.id,
            title: p.title,
            slug: p.slug,
            price,
            mrp,
            stock: Number(p.stockQuantity || 0),
            material: p.metal?.name,
            category: p.category?.name,
            imageUrl,
            url: `${websiteUrl}/product/${p.slug}`,
        };
    }
    searchWebsiteArticles(query) {
        const cfg = (0, env_config_1.getEnvConfig)();
        const q = (query || '').toLowerCase();
        const knowledgePages = [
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
        const matched = knowledgePages.filter((page) => page.keywords.some((kw) => q.includes(kw)));
        return (matched.length > 0 ? matched : knowledgePages.slice(0, 2)).slice(0, 2).map(({ title, summary, url }) => ({
            title,
            summary,
            url,
        }));
    }
};
exports.WhatsappCatalogService = WhatsappCatalogService;
exports.WhatsappCatalogService = WhatsappCatalogService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], WhatsappCatalogService);
//# sourceMappingURL=whatsapp-catalog.service.js.map