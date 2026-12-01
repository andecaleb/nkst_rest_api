import { Module } from '@nestjs/common';
import { ClassificationsController } from './classifications.controller';
import { ClassificationsService } from './classifications.service';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [AuditModule],
  controllers: [ClassificationsController],
  providers: [ClassificationsService],
  exports: [ClassificationsService],
})
export class ClassificationsModule {}
