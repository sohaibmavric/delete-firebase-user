# User Deletion API

A serverless NestJS application for handling user account deletions with asynchronous Firebase authentication cleanup.

## Architecture Overview

```mermaid
graph LR
    A[Client] -->|DELETE /users/:userId/:firebaseUid| B[API Lambda<br/>NestJS + VPC]
    B -->|Send Event| C[EventBridge]
    C -->|Trigger| D[Firebase Worker Lambda<br/>No VPC]
    D -->|Delete Auth User| E[Firebase Auth]
    
    style A fill:#e1f5ff
    style B fill:#fff4e1
    style C fill:#ffe1f5
    style D fill:#fff4e1
    style E fill:#e1ffe1
```

## System Flow

1. **API Endpoint**: Client sends DELETE request to `/users/:userId/:firebaseUid`
2. **Event Emission**: API Lambda emits event to EventBridge
3. **Async Processing**: Firebase Worker Lambda receives event and deletes user from Firebase Auth
4. **Response**: API returns immediately without waiting for Firebase deletion

## Project Structure

```
src/
├── lambda/
│   └── firebase-worker.ts      # EventBridge Lambda handler for Firebase deletion
├── users/
│   ├── users.controller.ts     # DELETE endpoint
│   ├── users.service.ts        # Business logic
│   └── dto/
│       └── delete-response.dto.ts
├── event-bridge.service.ts     # EventBridge integration
├── app.module.ts               # Root module
└── main.ts                     # NestJS + Lambda entry point
```

## Environment Variables

### API Lambda (VPC)
```bash
EVENT_BUS_NAME=default
NODE_ENV=development
```

### Firebase Worker Lambda (No VPC)
```bash
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_PRIVATE_KEY=-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----
FIREBASE_CLIENT_EMAIL=firebase-adminsdk@your-project.iam.gserviceaccount.com
```

## Setup & Installation

```bash
# Install dependencies
npm install

# Build the project
npm run build

# Test locally
npm run test:offline
```

## Deployment

```bash
# Deploy to AWS
serverless deploy

# Deploy to specific stage
serverless deploy --stage prod --region us-east-1
```

## API Endpoints

### Delete User Account

**Endpoint**: `DELETE /users/:userId/:firebaseUid`

**Parameters**:
- `userId` - Internal user ID (e.g., `user-123`)
- `firebaseUid` - Firebase authentication UID (e.g., `BNvioKg1n2T9aR0scKR6JsOY1w03`)

**Response**:
```json
{
  "success": true
}
```

**Example**:
```bash
curl -X DELETE https://your-api.execute-api.us-east-1.amazonaws.com/users/user-123/BNvioKg1n2T9aR0scKR6JsOY1w03
```

## Lambda Functions

### 1. API Lambda
- **Handler**: `dist/main.handler`
- **VPC**: Enabled (uses security groups and subnets)
- **Timeout**: 30 seconds
- **Memory**: 512 MB
- **Purpose**: Handles HTTP requests and emits EventBridge events

### 2. Firebase Worker Lambda
- **Handler**: `dist/lambda/firebase-worker.handler`
- **VPC**: Disabled (needs direct internet access)
- **Timeout**: 30 seconds
- **Memory**: 256 MB
- **Purpose**: Processes EventBridge events and deletes Firebase users

## EventBridge Event Schema

```json
{
  "source": "app.user",
  "detail-type": "firebase.user.delete",
  "detail": {
    "userId": "user-123",
    "firebaseUid": "BNvioKg1n2T9aR0scKR6JsOY1w03",
    "deletedAt": "2026-01-19T12:00:00.000Z"
  }
}
```

## Local Development

```bash
# Start development server
npm run start:dev

# Test with serverless offline
npm run test:offline

# Test Firebase worker locally
npm run test:worker
```

## Tech Stack

- **Framework**: NestJS
- **Runtime**: Node.js 20.x
- **Cloud**: AWS Lambda + EventBridge
- **Auth**: Firebase Admin SDK
- **Infrastructure**: Serverless Framework

## Key Features

- ✅ Asynchronous Firebase deletion
- ✅ Event-driven architecture
- ✅ VPC support for API Lambda
- ✅ Swagger/OpenAPI documentation
- ✅ Error handling and logging
- ✅ Idempotent operations

## Security Notes

- API Lambda runs in VPC for secure database access
- Firebase Worker runs outside VPC for internet connectivity
- IAM roles configured with least privilege
- Firebase credentials managed via environment variables

## Monitoring

- CloudWatch Logs for both Lambda functions
- EventBridge event tracking
- Firebase deletion success/failure logging

## Error Handling

- Returns 400 for invalid parameters
- Handles Firebase user-not-found gracefully
- Logs all errors to CloudWatch
- Throws errors for Lambda retry mechanism

---

**Service Name**: `test-user-deletion-api-dev`  
**Region**: `us-east-1`  
**Stage**: `dev`
