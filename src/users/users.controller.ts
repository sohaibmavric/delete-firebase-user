import {
  Controller,
  Delete,
  Param,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { DeleteResponseDto } from './dto/delete-response.dto';

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Delete(':userId/:firebaseUid')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Delete user account',
    description:
      'Deletes the user account from the database and triggers asynchronous Firebase user deletion via EventBridge',
  })
  @ApiParam({
    name: 'userId',
    description: 'Internal user ID',
    example: 'user-123',
  })
  @ApiParam({
    name: 'firebaseUid',
    description: 'Firebase user UID',
    example: 'BNvioKg1n2T9aR0scKR6JsOY1w03',
  })
  @ApiResponse({
    status: 200,
    description: 'User deletion initiated successfully',
    type: DeleteResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid parameters',
  })
  async deleteUser(
    @Param('userId') userId: string,
    @Param('firebaseUid') firebaseUid: string,
  ) {
    if (!userId || !firebaseUid) {
      throw new BadRequestException('userId and firebaseUid are required');
    }

    await this.usersService.deleteAccount(userId, firebaseUid);
    return { success: true };
  }
}
