import { Module } from '@nestjs/common';
import { AlertsModule } from '../alerts/alerts.module';
import {
  AdminProjectsController,
  ProjectsController,
} from './projects.controller';
import { ProjectsService } from './projects.service';

@Module({
  imports: [AlertsModule],
  controllers: [ProjectsController, AdminProjectsController],
  providers: [ProjectsService],
  exports: [ProjectsService],
})
export class ProjectsModule {}
