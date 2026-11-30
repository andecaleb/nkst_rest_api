import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { MessagesService } from './messages.service';
import {
  ApproveDirectMessageDto,
  CreateFlaggedKeywordDto,
  FilterMessagesDto,
  RejectDirectMessageDto,
  SendDirectMessageDto,
  UpdateFlaggedKeywordDto,
} from './dto/messages.dto';
import { AuthenticatedUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ROLES } from '../../common/constants/roles.constant';
import { NotSuspendedGuard } from '../../common/guards/not-suspended.guard';
import { UuidValidationPipe } from '../../common/pipes/uuid-validation.pipe';
import { PaginationQueryDto } from '../../common/utils/pagination.util';

@ApiTags('11 — Member Inbox & Flagged Keywords')
@ApiBearerAuth()
@Controller('messages')
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @UseGuards(NotSuspendedGuard)
  @Post()
  @ApiOperation({
    summary:
      'Send a message to a member (scans platform flagged keywords; queued for recipient Church Admin approval)',
  })
  sendMessage(@CurrentUser() sender: AuthenticatedUser, @Body() dto: SendDirectMessageDto) {
    return this.messagesService.sendMessage(sender, dto);
  }

  @Get('inbox')
  @ApiOperation({ summary: 'List approved messages in the signed-in member inbox' })
  getMyInbox(@CurrentUser() member: AuthenticatedUser, @Query() query: PaginationQueryDto) {
    return this.messagesService.getMyInbox(member, query);
  }

  @Get('sent')
  @ApiOperation({ summary: 'List messages sent by the signed-in member and their approval status' })
  getMySent(@CurrentUser() member: AuthenticatedUser, @Query() query: PaginationQueryDto) {
    return this.messagesService.getMySentMessages(member, query);
  }

  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @Get('approval-queue')
  @ApiOperation({
    summary:
      'View pending messages awaiting Church Admin approval before entering member inboxes',
  })
  getApprovalQueue(@CurrentUser() actor: AuthenticatedUser, @Query() query: FilterMessagesDto) {
    return this.messagesService.getApprovalQueue(actor, query);
  }

  @Roles(ROLES.PLATFORM_ADMIN)
  @Get('admin/all')
  @ApiOperation({
    summary:
      'General Admin oversight: view all platform messages across all churches with flagged/status filters',
  })
  listAllMessages(@Query() query: FilterMessagesDto) {
    return this.messagesService.listAllMessagesForPlatformAdmin(query);
  }

  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @Get('flagged-keywords')
  @ApiOperation({ summary: 'List platform-wide flagged keywords' })
  listFlaggedKeywords() {
    return this.messagesService.listFlaggedKeywords();
  }

  @Roles(ROLES.PLATFORM_ADMIN)
  @Post('flagged-keywords')
  @ApiOperation({ summary: 'Add a platform-wide flagged keyword (General Admin)' })
  createFlaggedKeyword(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateFlaggedKeywordDto,
  ) {
    return this.messagesService.createFlaggedKeyword(actor, dto);
  }

  @Roles(ROLES.PLATFORM_ADMIN)
  @Patch('flagged-keywords/:keywordId')
  @ApiOperation({ summary: 'Update a platform-wide flagged keyword (General Admin)' })
  updateFlaggedKeyword(
    @Param('keywordId', UuidValidationPipe) keywordId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: UpdateFlaggedKeywordDto,
  ) {
    return this.messagesService.updateFlaggedKeyword(keywordId, actor, dto);
  }

  @Roles(ROLES.PLATFORM_ADMIN)
  @Delete('flagged-keywords/:keywordId')
  @ApiOperation({ summary: 'Delete a platform-wide flagged keyword (General Admin)' })
  deleteFlaggedKeyword(
    @Param('keywordId', UuidValidationPipe) keywordId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.messagesService.deleteFlaggedKeyword(keywordId, actor);
  }

  @Get(':messageId')
  @ApiOperation({ summary: 'Read a single message (recipient if approved, sender, or admin)' })
  getMessageById(
    @Param('messageId', UuidValidationPipe) messageId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.messagesService.getMessageById(messageId, actor);
  }

  @Patch(':messageId/read')
  @ApiOperation({ summary: 'Mark an approved inbox message as read' })
  markAsRead(
    @Param('messageId', UuidValidationPipe) messageId: string,
    @CurrentUser() member: AuthenticatedUser,
  ) {
    return this.messagesService.markAsRead(messageId, member);
  }

  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @Patch(':messageId/approve')
  @ApiOperation({
    summary: 'Church Admin approves a pending message so it enters the recipient member inbox',
  })
  approveMessage(
    @Param('messageId', UuidValidationPipe) messageId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: ApproveDirectMessageDto,
  ) {
    return this.messagesService.approveMessage(messageId, actor, dto);
  }

  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @Patch(':messageId/reject')
  @ApiOperation({
    summary: 'Church Admin rejects a pending message (never enters the recipient inbox)',
  })
  rejectMessage(
    @Param('messageId', UuidValidationPipe) messageId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: RejectDirectMessageDto,
  ) {
    return this.messagesService.rejectMessage(messageId, actor, dto);
  }
}
