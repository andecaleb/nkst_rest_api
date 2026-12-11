import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AlertScope } from '@prisma/client';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ROLES } from '../../common/constants/roles.constant';
import { UuidValidationPipe } from '../../common/pipes/uuid-validation.pipe';
import {
  CreateAlertDto,
  CreateAlertTypeDto,
  FilterAlertsQueryDto,
  UpdateAlertDto,
  UpdateAlertMutePreferencesDto,
  UpdateAlertTypeDto,
} from './alerts.dto';
import { AlertsService } from './alerts.service';

@ApiTags('12 — Server Time')
@Controller('time')
export class ServerTimeController {
  constructor(private readonly alertsService: AlertsService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Get server UTC timestamp for clock-skew-safe countdowns' })
  getTime() {
    return this.alertsService.getServerTime();
  }
}

@ApiTags('13 — Alerts (Member)')
@ApiBearerAuth()
@Controller('alerts')
export class AlertsController {
  constructor(private readonly alertsService: AlertsService) {}

  @Get('launch')
  @ApiOperation({ summary: 'Fetch active launch carousel alerts for authenticated member' })
  getLaunchAlerts(@CurrentUser() user: AuthenticatedUser) {
    return this.alertsService.getLaunchAlerts(user);
  }

  @Get('types/active')
  @ApiOperation({ summary: 'List active alert types' })
  listActiveTypes() {
    return this.alertsService.listAlertTypes(false);
  }

  @Get('preferences/mute')
  @ApiOperation({ summary: 'Get member alert mute preferences (Urgent/Security unmutable)' })
  getMutePreferences(@CurrentUser() user: AuthenticatedUser) {
    return this.alertsService.getMutePreferences(user.id);
  }

  @Patch('preferences/mute')
  @ApiOperation({ summary: 'Update member alert mute preferences' })
  updateMutePreferences(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateAlertMutePreferencesDto,
  ) {
    return this.alertsService.updateMutePreferences(user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Paginated alert history (Notifications page)' })
  listMemberAlerts(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: FilterAlertsQueryDto,
  ) {
    return this.alertsService.listMemberAlerts(user, query);
  }

  @Post('mark-all-read')
  @ApiOperation({ summary: 'Mark all scoped alerts seen by current user' })
  markAllRead(@CurrentUser() user: AuthenticatedUser) {
    return this.alertsService.markAllRead(user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get full detail of a single scoped alert' })
  getAlertDetail(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', UuidValidationPipe) id: string,
  ) {
    return this.alertsService.getMemberAlertDetail(user, id);
  }

  @Post(':id/seen')
  @ApiOperation({ summary: 'Record seen timestamp for alert' })
  markSeen(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', UuidValidationPipe) id: string,
  ) {
    return this.alertsService.markSeen(user, id);
  }

  @Post(':id/dismiss')
  @ApiOperation({ summary: 'Dismiss non-urgent alert from launch carousel' })
  markDismissed(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', UuidValidationPipe) id: string,
  ) {
    return this.alertsService.markDismissed(user, id);
  }

  @Post(':id/acknowledge')
  @ApiOperation({ summary: 'Acknowledge urgent alert ("I understand")' })
  markAcknowledged(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', UuidValidationPipe) id: string,
  ) {
    return this.alertsService.markAcknowledged(user, id);
  }
}

@ApiTags('13 — Alerts (Admin)')
@ApiBearerAuth()
@Controller('admin')
export class AdminAlertsController {
  constructor(private readonly alertsService: AlertsService) {}

  @Get('alerts')
  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'List alerts for Superadmin or Church Admin dashboard' })
  listAdminAlerts(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: FilterAlertsQueryDto,
  ) {
    return this.alertsService.listAdminAlerts(actor, query);
  }

  @Get('alerts/reach-estimate')
  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @ApiQuery({ name: 'scope', enum: AlertScope, required: true })
  @ApiQuery({ name: 'targetRegionIds', required: false })
  @ApiQuery({ name: 'targetChurchIds', required: false })
  @ApiOperation({ summary: 'Estimate recipient member count for alert scope' })
  getReachEstimate(
    @CurrentUser() actor: AuthenticatedUser,
    @Query('scope') scope: AlertScope,
    @Query('targetRegionIds') targetRegionIds?: string,
    @Query('targetChurchIds') targetChurchIds?: string,
  ) {
    const regionIds = (targetRegionIds || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const churchIds = (targetChurchIds || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return this.alertsService.getReachEstimate(
      actor,
      scope,
      regionIds,
      churchIds,
    );
  }

  @Post('alerts')
  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Create/publish an alert (scope strictly enforced)' })
  createAlert(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateAlertDto,
  ) {
    return this.alertsService.createAlert(actor, dto);
  }

  @Patch('alerts/:id')
  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Edit alert (Superadmin any; Subadmin own only)' })
  updateAlert(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', UuidValidationPipe) id: string,
    @Body() dto: UpdateAlertDto,
  ) {
    return this.alertsService.updateAlert(actor, id, dto);
  }

  @Delete('alerts/:id')
  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Archive/delete alert (Superadmin any; Subadmin own only)' })
  deleteAlert(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', UuidValidationPipe) id: string,
  ) {
    return this.alertsService.deleteAlert(actor, id);
  }

  @Get('alert-types')
  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'List all alert types (including inactive for Superadmin)' })
  listAlertTypes(@Query('includeInactive') includeInactive?: string) {
    return this.alertsService.listAlertTypes(includeInactive === 'true');
  }

  @Post('alert-types')
  @Roles(ROLES.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Create a custom alert type (Superadmin only)' })
  createAlertType(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateAlertTypeDto,
  ) {
    return this.alertsService.createAlertType(actor, dto);
  }

  @Patch('alert-types/:keyOrId')
  @Roles(ROLES.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Update or deactivate an alert type (Superadmin only)' })
  updateAlertType(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('keyOrId') keyOrId: string,
    @Body() dto: UpdateAlertTypeDto,
  ) {
    return this.alertsService.updateAlertType(actor, keyOrId, dto);
  }
}
