import { Module } from '@nestjs/common';
import { PostsService } from './posts.service';
import { PostsController } from './posts.controller';
import { AnnouncementsService } from './announcements.service';
import { AnnouncementsController } from './announcements.controller';
import { MessagesService } from './messages.service';
import { MessagesController } from './messages.controller';

@Module({
  controllers: [PostsController, AnnouncementsController, MessagesController],
  providers: [PostsService, AnnouncementsService, MessagesService],
  exports: [PostsService, AnnouncementsService, MessagesService],
})
export class CommunicationModule {}
