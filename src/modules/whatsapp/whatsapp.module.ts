import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { WhatsappController } from './whatsapp.controller';
import { WhatsappService } from './whatsapp.service';
import { WhatsappCloudService } from './whatsapp-cloud.service';
import { WhatsappCatalogService } from './whatsapp-catalog.service';
import { WhatsappAiService } from './whatsapp-ai.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [WhatsappController],
  providers: [
    WhatsappService,
    WhatsappCloudService,
    WhatsappCatalogService,
    WhatsappAiService,
  ],
  exports: [WhatsappService, WhatsappCloudService],
})
export class WhatsappModule {}

