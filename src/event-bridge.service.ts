import { Injectable } from '@nestjs/common';
import {
  EventBridgeClient,
  PutEventsCommand,
} from '@aws-sdk/client-eventbridge';

@Injectable()
export class EventBridgeService {
  private readonly client: EventBridgeClient;

  constructor() {
    this.client = new EventBridgeClient({
      region: process.env.AWS_REGION || 'us-east-1',
    });
  }

  async emitFirebaseDeleteEvent(payload: {
    userId: string;
    firebaseUid: string;
  }): Promise<void> {
    const result = await this.client.send(
      new PutEventsCommand({
        Entries: [
          {
            Source: 'app.user',
            DetailType: 'firebase.user.delete',
            Detail: JSON.stringify({
              ...payload,
              deletedAt: new Date().toISOString(),
            }),
            EventBusName: process.env.EVENT_BUS_NAME,
          },
        ],
      }),
    );

    if (result.FailedEntryCount && result.FailedEntryCount > 0) {
      throw new Error(
        `EventBridge emission failed: ${result.FailedEntryCount} entries`,
      );
    }
  }
}
