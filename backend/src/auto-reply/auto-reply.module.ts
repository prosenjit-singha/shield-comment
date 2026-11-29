import { Module } from '@nestjs/common';
import { AutoReplyController } from './auto-reply.controller.js';
import { AutoReplyService } from './auto-reply.service.js';

/**
 * Auto-reply (AR-T1): its own module, separate from moderation. Templates tie an AI result
 * (category) and a user-defined meaning (phrases, no AI) to a reply text; the only rule is the
 * on/off switch. `ModerationModule` imports it for `AutoReplyService.replyFor`.
 */
@Module({
  controllers: [AutoReplyController],
  providers: [AutoReplyService],
  exports: [AutoReplyService],
})
export class AutoReplyModule {}
