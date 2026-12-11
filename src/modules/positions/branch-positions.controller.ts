import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PositionAssignmentsService } from './position-assignments.service';
import { AuthorizationService } from './authorization.service';
import { AssignPositionDto, UpdatePositionPermissionsDto } from './dto/positions.dto';
import { AuthenticatedUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import {
  POSITION_PERMISSION_CATALOG,
  POSITION_PERMISSIONS,
} from '../../common/constants/position-permissions.constant';
import { UuidValidationPipe } from '../../common/pipes/uuid-validation.pipe';

@ApiTags('14 — Branch Position Assignments & Permissions')
@ApiBearerAuth()
@Controller('branch/positions')
export class BranchPositionsController {
  constructor(
    private readonly assignmentsService: PositionAssignmentsService,
    private readonly authorizationService: AuthorizationService,
  ) {}

  @Get('permission-catalog')
  @ApiOperation({ summary: 'List the fixed code-defined branch permission catalog (labels & descriptions)' })
  getPermissionCatalog() {
    return POSITION_PERMISSION_CATALOG;
  }

  @Get('my-permissions')
  @ApiOperation({ summary: 'Get the authenticated member effective permissions in their branch' })
  async getMyPermissions(@CurrentUser() user: AuthenticatedUser) {
    const branchId = this.authorizationService.resolveUserBranchId(user);
    const [effective, isCatechismLeader] = await Promise.all([
      this.authorizationService.getEffectivePermissions(user, { branchId }),
      this.authorizationService.isCatechismLeader(user, branchId),
    ]);
    return {
      branchId,
      permissions: Array.from(effective),
      isCatechismLeader,
    };
  }

  @RequirePermission(POSITION_PERMISSIONS.POSITIONS_ASSIGN)
  @Get()
  @ApiOperation({
    summary: 'List active HQ positions with filled/remaining seats and holders for the acting user branch',
  })
  listForBranch(@CurrentUser() actor: AuthenticatedUser) {
    const branchId = this.authorizationService.resolveUserBranchId(actor);
    return this.assignmentsService.listForBranch(branchId);
  }

  @RequirePermission(POSITION_PERMISSIONS.POSITIONS_ASSIGN)
  @Post(':positionId/assignments')
  @ApiOperation({
    summary: 'Assign a branch member to an active HQ position (transactional seat-limit enforcement)',
  })
  assign(
    @Param('positionId', UuidValidationPipe) positionId: string,
    @Body() dto: AssignPositionDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    const branchId = this.authorizationService.resolveUserBranchId(actor);
    return this.assignmentsService.assign(branchId, positionId, dto.memberId, actor);
  }

  @RequirePermission(POSITION_PERMISSIONS.POSITIONS_ASSIGN)
  @Delete('assignments/:assignmentId')
  @ApiOperation({
    summary: 'Soft-unassign a member from a position (sets endedAt, preserves history, last-admin protected)',
  })
  unassign(
    @Param('assignmentId', UuidValidationPipe) assignmentId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.assignmentsService.unassign(assignmentId, actor);
  }

  @RequirePermission(POSITION_PERMISSIONS.BRANCH_SUPER_ADMIN)
  @Get(':positionId/permissions')
  @ApiOperation({ summary: 'Get configured permission keys for a position in the acting user branch' })
  getPositionPermissions(
    @Param('positionId', UuidValidationPipe) positionId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    const branchId = this.authorizationService.resolveUserBranchId(actor);
    return this.assignmentsService.getPositionPermissions(branchId, positionId);
  }

  @RequirePermission(POSITION_PERMISSIONS.BRANCH_SUPER_ADMIN)
  @Put(':positionId/permissions')
  @ApiOperation({
    summary: 'Replace configured permissions for a position in this branch only (Branch Admin / Super Admin)',
  })
  setPositionPermissions(
    @Param('positionId', UuidValidationPipe) positionId: string,
    @Body() dto: UpdatePositionPermissionsDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    const branchId = this.authorizationService.resolveUserBranchId(actor);
    return this.assignmentsService.setPositionPermissions(
      branchId,
      positionId,
      dto.permissions,
      actor,
    );
  }
}
