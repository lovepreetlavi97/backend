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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WhatsappController = void 0;
const common_1 = require("@nestjs/common");
const sharp = require("sharp");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const client_1 = require("@prisma/client");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const whatsapp_cloud_service_1 = require("./whatsapp-cloud.service");
const whatsapp_service_1 = require("./whatsapp.service");
let WhatsappController = class WhatsappController {
    constructor(whatsappService, cloudService) {
        this.whatsappService = whatsappService;
        this.cloudService = cloudService;
    }
    async mediaProxy(imageUrl, res) {
        if (!imageUrl || !/^https?:\/\//i.test(imageUrl)) {
            return res.status(400).send('Invalid url');
        }
        try {
            const upstream = await fetch(imageUrl);
            if (!upstream.ok) {
                return res.status(upstream.status).send('Upstream error');
            }
            const arrayBuf = await upstream.arrayBuffer();
            const jpegBuffer = await sharp(Buffer.from(arrayBuf))
                .rotate()
                .jpeg({ quality: 92, mozjpeg: true })
                .toBuffer();
            res.setHeader('Content-Type', 'image/jpeg');
            res.setHeader('Cache-Control', 'public, max-age=86400');
            return res.send(jpegBuffer);
        }
        catch {
            return res.status(500).send('Failed to process image');
        }
    }
    verifyWebhook(mode, token, challenge) {
        const verified = this.cloudService.verifyWebhookChallenge(mode, token, challenge);
        if (!verified) {
            throw new common_1.ForbiddenException('Webhook verification failed');
        }
        return verified;
    }
    async receiveWebhook(req, signature, body) {
        const valid = this.cloudService.verifySignature(req.rawBody, signature);
        if (!valid) {
            throw new common_1.ForbiddenException('Invalid webhook signature');
        }
        return this.whatsappService.handleWebhookPayload(body);
    }
    getStatus() {
        return this.cloudService.getConnectionStatus();
    }
    getConfig() {
        return this.whatsappService.getOrCreateConfig();
    }
    updateConfig(body) {
        return this.whatsappService.updateConfig(body);
    }
    listConversations() {
        return this.whatsappService.listConversations();
    }
    getConversation(id) {
        return this.whatsappService.getConversationDetail(id);
    }
    sendReply(id, body) {
        return this.whatsappService.sendManualReply(id, body.text);
    }
    updateConversation(id, body) {
        return this.whatsappService.updateConversationControls(id, body);
    }
};
exports.WhatsappController = WhatsappController;
__decorate([
    (0, common_1.Get)('media-proxy'),
    __param(0, (0, common_1.Query)('url')),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], WhatsappController.prototype, "mediaProxy", null);
__decorate([
    (0, common_1.Get)('webhook'),
    __param(0, (0, common_1.Query)('hub.mode')),
    __param(1, (0, common_1.Query)('hub.verify_token')),
    __param(2, (0, common_1.Query)('hub.challenge')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", void 0)
], WhatsappController.prototype, "verifyWebhook", null);
__decorate([
    (0, common_1.Post)('webhook'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Headers)('x-hub-signature-256')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", Promise)
], WhatsappController.prototype, "receiveWebhook", null);
__decorate([
    (0, common_1.Get)('admin/status'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], WhatsappController.prototype, "getStatus", null);
__decorate([
    (0, common_1.Get)('admin/config'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], WhatsappController.prototype, "getConfig", null);
__decorate([
    (0, common_1.Patch)('admin/config'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], WhatsappController.prototype, "updateConfig", null);
__decorate([
    (0, common_1.Get)('admin/conversations'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], WhatsappController.prototype, "listConversations", null);
__decorate([
    (0, common_1.Get)('admin/conversations/:id'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], WhatsappController.prototype, "getConversation", null);
__decorate([
    (0, common_1.Post)('admin/conversations/:id/reply'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], WhatsappController.prototype, "sendReply", null);
__decorate([
    (0, common_1.Patch)('admin/conversations/:id'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], WhatsappController.prototype, "updateConversation", null);
exports.WhatsappController = WhatsappController = __decorate([
    (0, common_1.Controller)('whatsapp'),
    __metadata("design:paramtypes", [whatsapp_service_1.WhatsappService,
        whatsapp_cloud_service_1.WhatsappCloudService])
], WhatsappController);
//# sourceMappingURL=whatsapp.controller.js.map