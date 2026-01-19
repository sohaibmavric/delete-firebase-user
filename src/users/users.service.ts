import { Injectable, Logger } from '@nestjs/common';
import { EventBridgeService } from '../event-bridge.service';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(private readonly eventBridge: EventBridgeService) {}

  async deleteAccount(userId: string, firebaseUid: string): Promise<void> {
    this.deleteUserFromDatabase(userId);
    await this.eventBridge.emitFirebaseDeleteEvent({ userId, firebaseUid });
    this.logger.log(`User ${userId} deletion initiated`);
  }

  private deleteUserFromDatabase(userId: string): void {
    // TODO: Implement your database deletion logic
    // Example: await this.userRepository.delete(userId);
    this.logger.debug(`Deleting user ${userId} from database`);
  }
}
