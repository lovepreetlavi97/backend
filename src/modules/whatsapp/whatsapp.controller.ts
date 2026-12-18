import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
  RawBodyRequest,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Role } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { WhatsappCloudService } from './whatsapp-cloud.service';
import { WhatsappService } from './whatsapp.service';

@Controller('whatsapp')
export class WhatsappController {
  constructor(
    private readonly whatsappService: WhatsappService,
    private readonly cloudService: WhatsappCloudService,
  ) {}

  @Get('webhook')
  verifyWebhook(
    @Query('hub.mode') mode?: string,
    @Query('hub.verify_token') token?: string,
    @Query('hub.challenge') challenge?: string,
  ) {
    const verified = this.cloudService.verifyWebhookChallenge(mode, token, challenge);
    if (!verified) {
      throw new ForbiddenException('Webhook verification failed');
    }
    return verified;
  }

  @Post('webhook')
  async receiveWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-hub-signature-256') signature: string | undefined,
    @Body() body: any,
  ) {
    const valid = this.cloudService.verifySignature(req.rawBody, signature);
    if (!valid) {
      throw new ForbiddenException('Invalid webhook signature');
    }
    return this.whatsappService.handleWebhookPayload(body);
  }

  @Get('admin/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  getStatus() {
    return this.cloudService.getConnectionStatus();
  }

  @Get('admin/config')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  getConfig() {
    return this.whatsappService.getOrCreateConfig();
  }

  @Patch('admin/config')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  updateConfig(
    @Body()
    body: {
      aiEnabled?: boolean;
      systemPrompt?: string;
      welcomeMessage?: string;
      handoverMessage?: string;
      maxRecommendations?: number;
    },
  ) {
    return this.whatsappService.updateConfig(body);
  }

  @Get('admin/conversations')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  listConversations() {
    return this.whatsappService.listConversations();
  }

  @Get('admin/conversations/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  getConversation(@Param('id') id: string) {
    return this.whatsappService.getConversationDetail(id);
  }

  @Post('admin/conversations/:id/reply')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  sendReply(@Param('id') id: string, @Body() body: { text: string }) {
    return this.whatsappService.sendManualReply(id, body.text);
  }

  @Patch('admin/conversations/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  updateConversation(
    @Param('id') id: string,
    @Body() body: { aiEnabled?: boolean; handoverToHuman?: boolean; handoverReason?: string },
  ) {
    return this.whatsappService.updateConversationControls(id, body);
  }
}
