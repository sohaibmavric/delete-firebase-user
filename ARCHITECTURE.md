# System Architecture Diagram

## High-Level Architecture

```mermaid
graph TB
    subgraph ClientLayer ["Client Layer"]
        A[HTTP Client]
    end
    
    subgraph AWSCloud ["AWS Cloud"]
        subgraph VPC
            B[API Gateway]
            C[NestJS API Lambda<br/>512MB / 30s<br/>VPC Enabled]
        end
        
        subgraph PublicInternet ["Public Internet Access"]
            E[Firebase Worker Lambda<br/>256MB / 30s<br/>No VPC]
        end
        
        F[CloudWatch Logs]
    end
    
    subgraph ExternalServices ["External Services"]
        G[Firebase Authentication]
    end
    
    A -->|DELETE /users/:userId/:firebaseUid| B
    B --> C
    C -->|"Async Invoke (Event)"| E
    E -->|Delete User| G
    C -.->|Logs| F
    E -.->|Logs| F
```

## Detailed Flow Diagram

```mermaid
sequenceDiagram
    participant Client
    participant API as API Lambda (VPC)
    participant Worker as Firebase Worker
    participant Firebase as Firebase Auth
    participant CW as CloudWatch
    
    Client->>API: DELETE /users/:userId/:firebaseUid
    activate API
    
    API->>API: Validate Parameters
    
    alt Invalid Parameters
        API-->>Client: 400 Bad Request
    end
    
    API->>Worker: "Async Invoke (Event)<br/>{userId, firebaseUid}"
    API->>CW: Log: Lambda Invoked
    API-->>Client: 200 OK<br/>{success: true}
    deactivate API
    
    activate Worker
    
    Worker->>Worker: Initialize Firebase SDK
    Worker->>CW: Log: Deleting user
    
    Worker->>Firebase: deleteUser(firebaseUid)
    
    alt User Exists
        Firebase-->>Worker: Success
        Worker->>CW: Log: Deleted successfully
    else User Not Found
        Firebase-->>Worker: auth/user-not-found
        Worker->>CW: Log: Already deleted
    else Other Error
        Firebase-->>Worker: Error
        Worker->>CW: Log: Deletion failed
        Worker-->>Worker: Throw Error (Retry)
    end
    
    deactivate Worker
```

## Component Architecture

```mermaid
graph LR
    subgraph APILambda ["API Lambda"]
        A1[main.ts<br/>Entry Point]
        A2[app.module.ts<br/>Root Module]
        A3[users.controller.ts<br/>DELETE Endpoint]
        A4[users.service.ts<br/>Business Logic]
        A5[lambda-invoker.service.ts<br/>AWS Lambda SDK]
        
        A1 --> A2
        A2 --> A3
        A3 --> A4
        A4 --> A5
    end
    
    subgraph FirebaseWorker ["Firebase Worker Lambda"]
        B1[firebase-worker.ts<br/>Handler]
        B2[Firebase Admin SDK]
        
        B1 --> B2
    end
    
    A5 -.->|"Async Invoke"| B1
```

## Data Flow

```mermaid
flowchart TD
    Start([Client Request]) --> Validate{Valid<br/>Parameters?}
    
    Validate -->|No| Return400[Return 400 Error]
    Validate -->|Yes| InvokeLambda[Invoke Firebase Worker Async]
    
    InvokeLambda --> Return200[Return 200 Success]
    InvokeLambda --> TriggerWorker[Firebase Worker Executes]
    
    TriggerWorker --> InitFirebase[Initialize Firebase SDK]
    
    InitFirebase --> CheckUser{User<br/>Exists?}
    
    CheckUser -->|Yes| DeleteUser[Delete from Firebase]
    CheckUser -->|Not Found| LogAlready[Log: Already Deleted]
    CheckUser -->|Error| LogError[Log Error & Retry]
    
    DeleteUser --> LogSuccess[Log: Success]
    
    LogSuccess --> EndWorker([Worker Complete])
    LogAlready --> EndWorker
    LogError --> EndWorker
    Return200 --> EndAPI([API Complete])
    Return400 --> EndAPI
```

## Network Topology

```mermaid
graph TB
    subgraph Internet
        Client[Client/Browser]
    end
    
    subgraph AWSRegion ["AWS Region: us-east-1"]
        subgraph PublicZone ["Public Zone"]
            AG[API Gateway<br/>HTTPS Endpoint]
            FW[Firebase Worker<br/>Public Lambda]
        end
        
        subgraph VPC
            subgraph PrivateSubnets ["Private Subnets"]
                SN1[subnet-089589f900bc61cda]
                SN2[subnet-0f0cbdac2ec70e80c]
            end
            
            subgraph SecurityGroup ["Security Group"]
                SG[sg-05256982a4bdd05cd]
                API[API Lambda]
            end
            
            API -.->|Attached| SG
            API -.->|Deployed in| SN1
            API -.->|Deployed in| SN2
        end
    end
    
    subgraph FirebaseCloud ["Firebase Cloud"]
        FA[Firebase Auth]
    end
    
    Client -->|HTTPS| AG
    AG --> API
    API -->|"Async Invoke"| FW
    FW -->|HTTPS| FA
```

## IAM Permissions

```mermaid
graph LR
    subgraph APILambdaRole ["API Lambda Role"]
        P1[lambda:InvokeFunction]
        P2[ec2:CreateNetworkInterface]
        P3[ec2:DescribeNetworkInterfaces]
        P4[ec2:DeleteNetworkInterface]
        P5[logs:*]
    end
    
    subgraph FirebaseWorkerRole ["Firebase Worker Role"]
        P6[logs:CreateLogGroup]
        P7[logs:CreateLogStream]
        P8[logs:PutLogEvents]
    end
    
    API[API Lambda] --> P1
    API --> P2
    API --> P3
    API --> P4
    API --> P5
    
    Worker[Firebase Worker] --> P6
    Worker --> P7
    Worker --> P8
```

## Deployment Pipeline

```mermaid
flowchart LR
    Code[Source Code] --> Build[npm run build]
    Build --> Package[Serverless Package]
    Package --> Deploy{Deploy Stage}
    
    Deploy -->|dev| DevStack[Dev Stack<br/>us-east-1]
    Deploy -->|prod| ProdStack[Prod Stack<br/>us-east-1]
    
    DevStack --> TestAPI[Test API]
    ProdStack --> Monitor[Monitor CloudWatch]
    
    TestAPI --> Success{Success?}
    Success -->|Yes| Done[Deployment Complete]
    Success -->|No| Rollback[Rollback]
    
    style Code fill:#E8EAF6
    style Build fill:#FFF9C4
    style Package fill:#FFF9C4
    style Deploy fill:#FFE0B2
    style DevStack fill:#C8E6C9
    style ProdStack fill:#FFCCBC
    style Done fill:#A5D6A7
    style Rollback fill:#EF9A9A
```

---

## Key Architectural Decisions

### 1. VPC vs Non-VPC Lambda Split
- **API Lambda**: In VPC for secure database access
- **Firebase Worker**: Outside VPC for direct Firebase API access

### 2. Asynchronous Processing
- Lambda async invocation decouples API response from Firebase deletion
- Client gets immediate response
- Firebase deletion happens independently
- $0 cost solution (no VPC endpoint required)

### 3. Direct Lambda Invocation Architecture
- Enables automatic retry logic for failed deletions (2 retries by default)
- Simple and cost-effective
- CloudWatch integration for monitoring
- No intermediary service needed

### 4. Idempotent Operations
- Firebase worker handles "user-not-found" gracefully
- Safe to retry events
- No duplicate deletion side effects

## Monitoring & Observability

- **CloudWatch Logs**: All Lambda invocations logged
- **Lambda Metrics**: Async invocation tracking, retry attempts, and dead-letter queue events
- **API Gateway Metrics**: Request/response monitoring
- **Custom Logging**: userId and firebaseUid in all logs

## Scalability Considerations

- Lambda auto-scales based on traffic
- Lambda async invocation handles high throughput with automatic retries
- Firebase Admin SDK connection pooling
- Concurrent execution limits configurable
- Zero cost for async invocation (no VPC endpoints needed)