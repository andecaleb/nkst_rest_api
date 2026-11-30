"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CommunicationModule = void 0;
const common_1 = require("@nestjs/common");
const posts_service_1 = require("./posts.service");
const posts_controller_1 = require("./posts.controller");
const announcements_service_1 = require("./announcements.service");
const announcements_controller_1 = require("./announcements.controller");
const messages_service_1 = require("./messages.service");
const messages_controller_1 = require("./messages.controller");
let CommunicationModule = class CommunicationModule {
};
exports.CommunicationModule = CommunicationModule;
exports.CommunicationModule = CommunicationModule = __decorate([
    (0, common_1.Module)({
        controllers: [posts_controller_1.PostsController, announcements_controller_1.AnnouncementsController, messages_controller_1.MessagesController],
        providers: [posts_service_1.PostsService, announcements_service_1.AnnouncementsService, messages_service_1.MessagesService],
        exports: [posts_service_1.PostsService, announcements_service_1.AnnouncementsService, messages_service_1.MessagesService],
    })
], CommunicationModule);
//# sourceMappingURL=communication.module.js.map