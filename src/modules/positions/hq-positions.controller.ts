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
import { PositionsService } from './positions.service';
import { CreatePositionDto, UpdatePositionDto } from './dto/positions.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { ROLES } from '../../common/constants/roles.constant';
import { AuthenticatedUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { UuidValidationPipe } from '../../common/pipes/uuid-validation.pipe';

@ApiTags('13 — HQ Position Management')
@ApiBearerAuth()
@Roles(ROLES.PLATFORM_ADMIN)
@Controller('hq/positions')
export class HqPositionsController {
  constructor(private readonly positionsService: PositionsService) {}

  @Get()
  @ApiQuery({ name: 'includeInactive', required: false, type: Boolean })
  @ApiOperation({ summary: 'List HQ church positions with branch usage counts (HQ Admin only)' })
  list(@Query('includeInactive') includeInactive?: string) {
    const showInactive = includeInactive === undefined ? true : includeInactive !== 'false';
    return this.positionsService.listPositions(showInactive);
  }

  @Post()
  @ApiOperation({ summary: 'Create an HQ church position (HQ Admin only)' })
  create(@Body() dto: CreatePositionDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.positionsService.createPosition(dto, actor);
  }

  @Patch(':positionId')
  @ApiOperation({
    summary: 'Update an HQ position; rejects lowering maxSeats below active branch counts',
  })
  update(
    @Param('positionId', UuidValidationPipe) positionId: string,
    @Body() dto: UpdatePositionDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.positionsService.updatePosition(positionId, dto, actor);
  }

  @Patch(':positionId/deactivate')
  @ApiOperation({
    summary: 'Deactivate an HQ position (keeps history, blocks new assignments, suspends permissions)',
  })
  deactivate(
    @Param('positionId', UuidValidationPipe) positionId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.positionsService.setActiveStatus(positionId, false, actor);
  }

  @Patch(':positionId/reactivate')
  @ApiOperation({ summary: 'Reactivate an HQ position (HQ Admin only)' })
  reactivate(
    @Param('positionId', UuidValidationPipe) positionId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.positionsService.setActiveStatus(positionId, true, actor);
  }

  @Delete(':positionId')
  @ApiOperation({
    summary: 'Delete an HQ position (rejected if any assignment history exists)',
  })
  remove(
    @Param('positionId', UuidValidationPipe) positionId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.positionsService.deletePosition(positionId, actor);
  }
}
