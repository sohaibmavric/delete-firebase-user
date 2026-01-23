import { Injectable } from '@nestjs/common';
import { LambdaClient, InvokeCommand } from '@aws-sdk/client-lambda';

@Injectable()
export class LambdaInvokerService {
  private readonly client: LambdaClient;

  constructor() {
    this.client = new LambdaClient({
      region: process.env.AWS_REGION || 'us-east-1',
    });
  }

  async invokeFirebaseWorker(payload: {
    userId: string;
    firebaseUid: string;
  }): Promise<void> {
    const functionName = process.env.FIREBASE_WORKER_FUNCTION_NAME;

    if (!functionName) {
      throw new Error(
        'FIREBASE_WORKER_FUNCTION_NAME environment variable is not set',
      );
    }

    const result = await this.client.send(
      new InvokeCommand({
        FunctionName: functionName,
        InvocationType: 'Event', // Async invocation (fire-and-forget)
        Payload: JSON.stringify({
          ...payload,
          deletedAt: new Date().toISOString(),
        }),
      }),
    );

    // For async invocations, statusCode 202 means accepted
    if (result.StatusCode !== 202) {
      throw new Error(
        `Lambda invocation failed with status code: ${result.StatusCode}`,
      );
    }
  }
}
