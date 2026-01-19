# System Architecture Diagram

## High-Level Architecture

```mermaid
graph TB
    subgraph "Client Layer"
        A[HTTP Client]
    end
    
    subgraph "AWS Cloud"
        subgraph "VPC"
            B[API Gateway]
            C[NestJS API Lambda<br/>512MB / 30s<br/>VPC Enabled]
        end
        
        D[EventBridge<br/>Default Bus]
        
        subgraph "Public Internet Access"
            E[Firebase Worker Lambda<br/>256MB / 30s<br/>No VPC]
        end
        
        F[CloudWatch Logs]
    end
    
    subgraph "External Services"
        G[Firebase Authentication]
    end
    
    A -->|DELETE /users/:userId/:firebaseUid| B
    B --> C
    C -->|Emit Event<br/>firebase.user.delete| D
    D -->|Trigger| E
    E -->|Delete User| G
    C -.->|Logs| F
    E -.->|Logs| F
    
    style A fill:#4A90E2,stroke:#2E5C8A,color:#fff
    style B fill:#50C878,stroke:#2E7D4E,color:#fff
    style C fill:#FFB84D,stroke:#CC8F3D,color:#000
    style D fill:#E94B3C,stroke:#B83830,color:#fff
    style E fill:#FFB84D,stroke:#CC8F3D,color:#000
    style F fill:#9B59B6,stroke:#7D3C98,color:#fff
    style G fill:#4CAF50,stroke:#2E7D32,color:#fff
```

## Detailed Flow Diagram

```mermaid
sequenceDiagram
    participant Client
    participant API as API Lambda (VPC)
    participant EB as EventBridge
    participant Worker as Firebase Worker
    participant Firebase as Firebase Auth
    participant CW as CloudWatch
    
    Client->>API: DELETE /users/:userId/:firebaseUid
    activate API
    
    API->>API: Validate Parameters
    
    alt Invalid Parameters
        API-->>Client: 400 Bad Request
    end
    
    API->>EB: PutEvents<br/>{source: "app.user",<br/>detail-type: "firebase.user.delete"}
    API->>CW: Log: Event Sent
    API-->>Client: 200 OK<br/>{success: true}
    deactivate API
    
    EB->>Worker: Trigger Event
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
        Worker-->>EB: Throw Error (Retry)
    end
    
    deactivate Worker
```

## Component Architecture

```mermaid
graph LR
    subgraph "API Lambda"
        A1[main.ts<br/>Entry Point]
        A2[app.module.ts<br/>Root Module]
        A3[users.controller.ts<br/>DELETE Endpoint]
        A4[users.service.ts<br/>Business Logic]
        A5[event-bridge.service.ts<br/>AWS SDK]
        
        A1 --> A2
        A2 --> A3
        A3 --> A4
        A4 --> A5
    end
    
    subgraph "Firebase Worker Lambda"
        B1[firebase-worker.ts<br/>Handler]
        B2[Firebase Admin SDK]
        
        B1 --> B2
    end
    
    A5 -.->|Event| B1
    
    style A1 fill:#e3f2fd
    style A2 fill:#e3f2fd
    style A3 fill:#fff3e0
    style A4 fill:#fff3e0
    style A5 fill:#fce4ec
    style B1 fill:#e8f5e9
    style B2 fill:#e8f5e9
```

## Data Flow

```mermaid
flowchart TD
    Start([Client Request]) --> Validate{Valid<br/>Parameters?}
    
    Validate -->|No| Return400[Return 400 Error]
    Validate -->|Yes| EmitEvent[Emit EventBridge Event]
    
    EmitEvent --> Return200[Return 200 Success]
    EmitEvent --> EventQueue[Event in Queue]
    
    EventQueue --> TriggerWorker[Trigger Firebase Worker]
    TriggerWorker --> InitFirebase[Initialize Firebase SDK]
    
    InitFirebase --> CheckUser{User<br/>Exists?}
    
    CheckUser -->|Yes| DeleteUser[Delete from Firebase]
    CheckUser -->|Not Found| LogAlready[Log: Already Deleted]
    CheckUser -->|Error| LogError[Log Error & Retry]
    
    DeleteUser --> LogSuccess[Log: Success]
    
    LogSuccess --> End([Complete])
    LogAlready --> End
    LogError --> End
    Return200 --> End
    Return400 --> End
    
    style Start fill:#4CAF50,color:#fff
    style End fill:#F44336,color:#fff
    style Validate fill:#FFC107
    style CheckUser fill:#FFC107
    style Return200 fill:#8BC34A
    style Return400 fill:#FF5722
    style DeleteUser fill:#2196F3,color:#fff
```

## Network Topology

```mermaid
graph TB
    subgraph Internet
        Client[Client/Browser]
    end
    
    subgraph "AWS Region: us-east-1"
        subgraph "Public Zone"
            AG[API Gateway<br/>HTTPS Endpoint]
            EB[EventBridge]
            FW[Firebase Worker<br/>Public Lambda]
        end
        
        subgraph "VPC"
            subgraph "Private Subnets"
                SN1[subnet-089589f900bc61cda]
                SN2[subnet-0f0cbdac2ec70e80c]
            end
            
            subgraph "Security Group"
                SG[sg-05256982a4bdd05cd]
                API[API Lambda]
            end
            
            API -.->|Attached| SG
            API -.->|Deployed in| SN1
            API -.->|Deployed in| SN2
        end
    end
    
    subgraph "Firebase Cloud"
        FA[Firebase Auth]
    end
    
    Client -->|HTTPS| AG
    AG --> API
    API -->|PutEvents| EB
    EB -->|Invoke| FW
    FW -->|HTTPS| FA
    
    style Client fill:#64B5F6
    style AG fill:#81C784
    style API fill:#FFB74D
    style EB fill:#E57373
    style FW fill:#FFB74D
    style FA fill:#AED581
    style SG fill:#90CAF9
```

## IAM Permissions

```mermaid
graph LR
    subgraph "API Lambda Role"
        P1[events:PutEvents]
        P2[ec2:CreateNetworkInterface]
        P3[ec2:DescribeNetworkInterfaces]
        P4[ec2:DeleteNetworkInterface]
        P5[logs:*]
    end
    
    subgraph "Firebase Worker Role"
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
    
    style API fill:#FFB74D
    style Worker fill:#FFB74D
    style P1 fill:#E1F5FE
    style P2 fill:#E1F5FE
    style P3 fill:#E1F5FE
    style P4 fill:#E1F5FE
    style P5 fill:#E1F5FE
    style P6 fill:#F3E5F5
    style P7 fill:#F3E5F5
    style P8 fill:#F3E5F5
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
- EventBridge decouples API response from Firebase deletion
- Client gets immediate response
- Firebase deletion happens independently

### 3. Event-Driven Architecture
- Enables retry logic for failed deletions
- Easy to add more workers/handlers
- CloudWatch integration for monitoring

### 4. Idempotent Operations
- Firebase worker handles "user-not-found" gracefully
- Safe to retry events
- No duplicate deletion side effects

## Monitoring & Observability

- **CloudWatch Logs**: All Lambda invocations logged
- **EventBridge Metrics**: Event delivery tracking
- **API Gateway Metrics**: Request/response monitoring
- **Custom Logging**: userId and firebaseUid in all logs

## Scalability Considerations

- Lambda auto-scales based on traffic
- EventBridge handles high throughput
- Firebase Admin SDK connection pooling
- Concurrent execution limits configurable
