import { Global, Module } from '@nestjs/common';
import { AuthorizationService } from './authorization.service';
import { PositionsService } from './positions.service';
import { PositionAssignmentsService } from './position-assignments.service';
import { HqPositionsController } from './hq-positions.controller';
import { BranchPositionsController } from './branch-positions.controller';

@Global()
@Module({
  controllers: [HqPositionsController, BranchPositionsController],
  providers: [AuthorizationService, PositionsService, PositionAssignmentsService],
  exports: [AuthorizationService, PositionsService, PositionAssignmentsService],
})
export class PositionsModule {}
