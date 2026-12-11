import { Module } from '@nestjs/common';
import {
  AdminAlertsController,
  AlertsController,
  ServerTimeController,
} from './alerts.controller';
import { AlertsService } from './alerts.service';

@Module({
  controllers: [ServerTimeController, AlertsController, AdminAlertsController],
  providers: [AlertsService],
  exports: [AlertsService],
})
export class AlertsModule {}
