import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { IdentityService } from './identity.service';
import {
  AddAdminAssignmentDto,
  AssignChurchAdminDto,
  CreateChurchDto,
  CreateRegionDto,
  FilterChurchesDto,
  UpdateChurchDto,
  UpdateRegionDto,
} from './dto/church.dto';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ROLES } from '../../common/constants/roles.constant';
import { AuthenticatedUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { UuidValidationPipe } from '../../common/pipes/uuid-validation.pipe';

@ApiTags('03 — Churches & Affiliation')
@Controller('churches')
export class IdentityController {
  constructor(private readonly identityService: IdentityService) {}

  @Public()
  @Get('locations')
  @ApiOperation({ summary: 'List Nigerian states and LGAs for registration and church directory' })
  getLocations() {
    return this.identityService.getNigerianLocations();
  }

  @Public()
  @Get()
  @ApiOperation({ summary: 'Browse and search NKST church directory (CHR-01)' })
  listChurches(@Query() query: FilterChurchesDto) {
    return this.identityService.listChurches(query);
  }

  @Public()
  @Get('map')
  @ApiQuery({ name: 'state', required: false })
  @ApiOperation({ summary: 'Get church geo-location pins for map view (CHR-08)' })
  getMapPins(@Query('state') state?: string) {
    return this.identityService.getChurchMapPins(state);
  }

  @Public()
  @Get('regions')
  @ApiQuery({ name: 'includeInactive', required: false })
  @ApiOperation({ summary: 'List configurable denomination regions/councils' })
  listRegions(@Query('includeInactive') includeInactive?: string) {
    return this.identityService.listRegions(includeInactive === 'true');
  }

  @ApiBearerAuth()
  @Roles(ROLES.PLATFORM_ADMIN)
  @Post('regions')
  @ApiOperation({ summary: 'Create a configurable region/council (Superadmin)' })
  createRegion(@Body() dto: CreateRegionDto, @CurrentUser() user: AuthenticatedUser) {
    return this.identityService.createRegion(dto, user.id);
  }

  @ApiBearerAuth()
  @Roles(ROLES.PLATFORM_ADMIN)
  @Patch('regions/:regionId')
  @ApiOperation({ summary: 'Update a configurable region/council (Superadmin)' })
  updateRegion(
    @Param('regionId', UuidValidationPipe) regionId: string,
    @Body() dto: UpdateRegionDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.identityService.updateRegion(regionId, dto, user.id);
  }

  @ApiBearerAuth()
  @Roles(ROLES.PLATFORM_ADMIN)
  @Delete('regions/:regionId')
  @ApiOperation({ summary: 'Delete a region and unlink all churches in it (Superadmin)' })
  deleteRegion(
    @Param('regionId', UuidValidationPipe) regionId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.identityService.deleteRegion(regionId, user.id);
  }

  @Public()
  @Get(':churchId')
  @ApiOperation({ summary: 'Get church detail page with counts and previews (CHR-02)' })
  getChurchDetail(
    @Param('churchId', UuidValidationPipe) churchId: string,
    @CurrentUser() viewer?: AuthenticatedUser,
  ) {
    return this.identityService.getChurchDetail(churchId, viewer);
  }

  @ApiBearerAuth()
  @Roles(ROLES.PLATFORM_ADMIN)
  @Post()
  @ApiOperation({ summary: 'Create a church record (Platform Admin — CHR-03)' })
  createChurch(@Body() dto: CreateChurchDto, @CurrentUser() user: AuthenticatedUser) {
    return this.identityService.createChurch(dto, user.id);
  }

  @ApiBearerAuth()
  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @Patch(':churchId')
  @ApiOperation({ summary: 'Update church details (CHR-03, CHR-09)' })
  updateChurch(
    @Param('churchId', UuidValidationPipe) churchId: string,
    @Body() dto: UpdateChurchDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.identityService.updateChurch(churchId, dto, user);
  }

  @ApiBearerAuth()
  @Roles(ROLES.PLATFORM_ADMIN)
  @Patch(':churchId/admin')
  @ApiOperation({ summary: 'Assign or replace sole Church Admin (Platform Admin — CHR-04)' })
  assignChurchAdmin(
    @Param('churchId', UuidValidationPipe) churchId: string,
    @Body() dto: AssignChurchAdminDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.identityService.assignChurchAdmin(churchId, dto, user.id);
  }

  @ApiBearerAuth()
  @Roles(ROLES.PLATFORM_ADMIN)
  @Patch(':churchId/deactivate')
  @ApiOperation({ summary: 'Mark a church inactive; blocks new registrations (CHR-07)' })
  deactivateChurch(
    @Param('churchId', UuidValidationPipe) churchId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.identityService.deactivateChurch(churchId, user.id);
  }

  @ApiBearerAuth()
  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @Get(':churchId/admin-assignments')
  @ApiOperation({ summary: 'List Subadmin assignments for a church' })
  listAdminAssignments(@Param('churchId', UuidValidationPipe) churchId: string) {
    return this.identityService.listAdminAssignments(churchId);
  }

  @ApiBearerAuth()
  @Roles(ROLES.PLATFORM_ADMIN)
  @Post(':churchId/admin-assignments')
  @ApiOperation({ summary: 'Assign a Subadmin to a church (supports multi-church Subadmins)' })
  addAdminAssignment(
    @Param('churchId', UuidValidationPipe) churchId: string,
    @Body() dto: AddAdminAssignmentDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.identityService.addAdminAssignment(churchId, dto, user.id);
  }

  @ApiBearerAuth()
  @Roles(ROLES.PLATFORM_ADMIN)
  @Delete(':churchId/admin-assignments/:userId')
  @ApiOperation({ summary: 'Remove a Subadmin assignment from a church' })
  removeAdminAssignment(
    @Param('churchId', UuidValidationPipe) churchId: string,
    @Param('userId', UuidValidationPipe) userId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.identityService.removeAdminAssignment(churchId, userId, user.id);
  }
}
