import { Injectable, Logger } from '@nestjs/common';
import { LambdaInvokerService } from '../lambda-invoker.service';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(private readonly lambdaInvoker: LambdaInvokerService) {}

  async deleteAccount(userId: string, firebaseUid: string): Promise<void> {
    this.deleteUserFromDatabase(userId);
    await this.lambdaInvoker.invokeFirebaseWorker({ userId, firebaseUid });
    this.logger.log(`User ${userId} deletion initiated`);
  }

  private deleteUserFromDatabase(userId: string): void {
    // TODO: Implement your database deletion logic
    // Example: await this.userRepository.delete(userId);
    this.logger.debug(`Deleting user ${userId} from database`);
  }
}
