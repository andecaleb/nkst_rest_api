import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { OnboardingService } from './onboarding.service';
import {
  AcknowledgeMemberDto,
  DirectValidateMemberDto,
  RejectVerificationDto,
  ReviewVerificationDto,
  SubmitVerificationRequestDto,
} from './dto/verification.dto';
import { AuthenticatedUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { POSITION_PERMISSIONS } from '../../common/constants/position-permissions.constant';
import { VerifiedMemberGuard } from '../../common/guards/verified-member.guard';
import { UuidValidationPipe } from '../../common/pipes/uuid-validation.pipe';

@ApiTags('04 — Membership Verification')
@ApiBearerAuth()
@Controller('verification')
export class OnboardingController {
  constructor(private readonly onboardingService: OnboardingService) {}

  @Get('me')
  @ApiOperation({ summary: 'Get own verification status, acknowledgement counter, and history (VER-01, VER-05, VER-06)' })
  getMyStatus(@CurrentUser() user: AuthenticatedUser) {
    return this.onboardingService.getMyVerificationStatus(user);
  }

  @Post('requests')
  @ApiOperation({ summary: 'Submit a membership verification request via any of the 4 pathways (VER-01)' })
  submitRequest(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SubmitVerificationRequestDto,
  ) {
    return this.onboardingService.submitRequest(user, dto);
  }

  @UseGuards(VerifiedMemberGuard)
  @Post('requests/:requestId/acknowledge')
  @ApiOperation({ summary: 'Acknowledge a member verification request (Pathway B — verified members only)' })
  acknowledge(
    @Param('requestId', UuidValidationPipe) requestId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AcknowledgeMemberDto,
  ) {
    return this.onboardingService.acknowledgeRequest(requestId, user, dto);
  }

  @Get('queue')
  @ApiQuery({ name: 'churchId', required: false })
  @ApiQuery({ name: 'pathway', required: false })
  @ApiOperation({
    summary:
      'View verification review queue (VER-03 — requires members.verify, or Catechism Leader for catechism pathway)',
  })
  getQueue(
    @CurrentUser() actor: AuthenticatedUser,
    @Query('churchId') churchId?: string,
    @Query('pathway') pathway?: string,
  ) {
    return this.onboardingService.getVerificationQueue(actor, churchId, pathway);
  }

  @Patch('requests/:requestId/approve')
  @ApiOperation({
    summary:
      'Approve a verification request and release held content (VER-07 — requires members.verify, or Catechism Leader for catechism pathway)',
  })
  approve(
    @Param('requestId', UuidValidationPipe) requestId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: ReviewVerificationDto,
  ) {
    return this.onboardingService.approveRequest(requestId, actor, dto);
  }

  @Patch('requests/:requestId/reject')
  @ApiOperation({
    summary:
      'Reject a verification request with a mandatory reason (VER-04 — requires members.verify, or Catechism Leader for catechism pathway)',
  })
  reject(
    @Param('requestId', UuidValidationPipe) requestId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: RejectVerificationDto,
  ) {
    return this.onboardingService.rejectRequest(requestId, actor, dto);
  }

  @RequirePermission(POSITION_PERMISSIONS.MEMBERS_VERIFY, { allowPlatformAdmin: true })
  @Post('direct-validate')
  @ApiOperation({
    summary:
      'Directly validate a member via Church (Pathway C) or Platform (Pathway D) validation (requires members.verify)',
  })
  directValidate(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: DirectValidateMemberDto,
  ) {
    return this.onboardingService.directValidate(actor, dto);
  }

  @RequirePermission(POSITION_PERMISSIONS.MEMBERS_VERIFY, { allowPlatformAdmin: true })
  @Patch('members/:memberId/unverify')
  @ApiOperation({ summary: 'Revoke a branch member verification status (requires members.verify)' })
  unverifyMember(
    @Param('memberId', UuidValidationPipe) memberId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: ReviewVerificationDto,
  ) {
    return this.onboardingService.unverifyMember(memberId, actor, dto);
  }
}
