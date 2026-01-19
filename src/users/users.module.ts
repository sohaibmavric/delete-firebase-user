import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { EventBridgeService } from '../event-bridge.service';

@Module({
  controllers: [UsersController],
  providers: [UsersService, EventBridgeService],
  exports: [UsersService],
})
export class UsersModule {}
