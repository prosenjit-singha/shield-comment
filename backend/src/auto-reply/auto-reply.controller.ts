import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { WorkspaceContext } from '../auth/auth-session.js';
import { CurrentWorkspace } from '../auth/decorators/current-workspace.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { WorkspaceAccessGuard } from '../auth/guards/workspace-access.guard.js';
import { AutoReplyService } from './auto-reply.service.js';
import {
  type AutoReplyOverview,
  type AutoReplyTemplateResponse,
  CreateAutoReplyTemplateDto,
  UpdateAutoReplySettingsDto,
  UpdateAutoReplyTemplateDto,
} from './dto/auto-reply.dto.js';

/** Auto-reply module (AR-T1): owner/admin only, like the moderation policy. Routes in the DTO file. */
@Controller('workspaces/:workspaceId/auto-reply')
@UseGuards(WorkspaceAccessGuard)
@Roles('owner', 'admin')
export class AutoReplyController {
  constructor(private readonly autoReply: AutoReplyService) {}

  @Get()
  get(
    @CurrentWorkspace() workspace: WorkspaceContext,
  ): Promise<AutoReplyOverview> {
    return this.autoReply.overview(workspace.id);
  }

  @Patch()
  setEnabled(
    @CurrentWorkspace() workspace: WorkspaceContext,
    @Body() dto: UpdateAutoReplySettingsDto,
  ): Promise<AutoReplyOverview> {
    return this.autoReply.setEnabled(workspace.id, dto.enabled);
  }

  @Post('templates')
  create(
    @CurrentWorkspace() workspace: WorkspaceContext,
    @Body() dto: CreateAutoReplyTemplateDto,
  ): Promise<AutoReplyTemplateResponse> {
    return this.autoReply.create(workspace.id, dto);
  }

  @Patch('templates/:templateId')
  update(
    @CurrentWorkspace() workspace: WorkspaceContext,
    @Param('templateId', new ParseUUIDPipe()) templateId: string,
    @Body() dto: UpdateAutoReplyTemplateDto,
  ): Promise<AutoReplyTemplateResponse> {
    return this.autoReply.update(workspace.id, templateId, dto);
  }

  @Delete('templates/:templateId')
  @HttpCode(204)
  remove(
    @CurrentWorkspace() workspace: WorkspaceContext,
    @Param('templateId', new ParseUUIDPipe()) templateId: string,
  ): Promise<void> {
    return this.autoReply.remove(workspace.id, templateId);
  }
}
