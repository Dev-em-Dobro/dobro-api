import { Module } from '@nestjs/common';

import { PurchaseAccessService } from './purchase-access.service';
import { WebhooksController } from './webhooks.controller';

@Module({
  controllers: [WebhooksController],
  providers: [PurchaseAccessService],
})
export class WebhooksModule {}
