import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { LambdaInvokerService } from '../lambda-invoker.service';

@Module({
  controllers: [UsersController],
  providers: [UsersService, LambdaInvokerService],
  exports: [UsersService],
})
export class UsersModule {}
