
# Amazon EKS Architecture

## 1. What is EKS?

Amazon Elastic Kubernetes Service (EKS) is AWS's managed Kubernetes service.

It allows us to run Kubernetes workloads without managing the Kubernetes control-plane infrastructure ourselves.

However, managed Kubernetes does not mean AWS manages everything.

We still need to understand and configure compute, networking, security, storage, workloads, and scaling.

## 2. High-Level Architecture

An EKS cluster has two major parts:

1. Control Plane
2. Data Plane (Worker Nodes and Workloads)

```mermaid
flowchart TB
    U[Developer / kubectl]
    AWS[AWS EKS Control Plane]
    API[API Server]
    ETCD[(etcd)]
    SCHED[Scheduler]
    CM[Controller Manager]

    subgraph VPC["Customer VPC"]
        subgraph NODES["Worker Nodes"]
            N1[EC2 Node 1]
            N2[EC2 Node 2]
            P1[Backend Pod]
            P2[Backend Pod]
            P3[Worker Pod]
        end
    end

    U --> API
    AWS --> API
    API <--> ETCD
    API --> SCHED
    API --> CM
    SCHED --> N1
    SCHED --> N2
    N1 --> P1
    N1 --> P2
    N2 --> P3
```

## 3. Control Plane

The control plane manages the desired state of the Kubernetes cluster.

AWS manages the underlying control-plane infrastructure and its availability.

Important components:

| Component | Responsibility |
|---|---|
| API Server | Entry point for Kubernetes API requests |
| etcd | Stores cluster state and configuration |
| Scheduler | Selects suitable Nodes for new Pods |
| Controller Manager | Runs controllers that reconcile actual state with desired state |

### How it works

Suppose we create a Deployment with three replicas.

1. `kubectl` sends a request to the API Server.
2. The API Server validates and processes the request.
3. The desired state is persisted in etcd.
4. Controllers observe that three replicas are required.
5. The scheduler assigns unscheduled Pods to suitable Nodes.
6. Kubelet on those Nodes works with the container runtime to start containers.
7. Controllers continuously reconcile the actual state.

The control plane keeps working toward the desired state.

## 4. Data Plane

The data plane provides the compute capacity where application workloads run.

Depending on the EKS compute model, workloads may run on:

- EC2 Managed Node Groups
- Self-managed EC2 Nodes
- AWS Fargate

Worker Nodes contain important components:

| Component | Responsibility |
|---|---|
| Kubelet | Communicates with the API Server and manages Pods on the Node |
| Container Runtime | Runs containers |
| kube-proxy or equivalent data-plane networking | Implements Service networking, depending on cluster configuration |
| CNI Plugin | Configures Pod networking |

## 5. AWS Responsibilities vs User Responsibilities

| Area | AWS | User |
|---|---|---|
| Control Plane | Manages underlying infrastructure and availability | Configures and operates Kubernetes workloads |
| Worker Nodes | Provides managed options | Chooses compute capacity and workload requirements |
| Networking | Provides VPC infrastructure | Designs subnets, routes and security |
| IAM | Provides IAM services | Defines identities and least-privilege permissions |
| Storage | Provides EBS, EFS and S3 | Chooses storage and configures integration |
| Applications | No application ownership | Deploys and operates applications |

The exact division depends on the compute option and EKS configuration.

## 6. Control Plane Communication

The EKS control plane runs in AWS-managed infrastructure.

AWS establishes managed network connectivity to the customer VPC through EKS-managed network interfaces.

This allows the control plane to communicate with worker Nodes.

EKS clusters can expose their Kubernetes API endpoint through:

- Public endpoint
- Private endpoint
- Both public and private endpoints

A private endpoint requires a private network path, such as VPN or Direct Connect, for access from outside the VPC.

## 7. Important Production Considerations

### Control Plane Availability

Even if application Nodes are healthy, control-plane availability matters because Kubernetes API operations depend on it.

### Node Failure

If a Node fails:

1. Kubernetes detects the Node's unhealthy state.
2. Workloads may be recreated elsewhere if their controllers and policies allow it.
3. New Pods need available cluster capacity.
4. If no capacity exists, Pods remain Pending.

### Capacity Planning

A healthy control plane does not guarantee enough worker capacity.

We must plan:

- CPU and memory requests
- Node capacity
- Pod density
- Subnet IP availability
- Availability Zone distribution

## 8. Key Takeaways

- EKS is a managed Kubernetes control plane.
- The control plane manages desired state.
- Worker Nodes execute application workloads.
- AWS manages the control-plane infrastructure, not every operational decision.
- Node failures require workload reconciliation and sufficient replacement capacity.
- Networking and compute capacity must be planned together.

## 9. References

- [Amazon EKS Documentation](https://docs.aws.amazon.com/eks/latest/userguide/what-is-eks.html)
- [EKS Cluster Architecture](https://docs.aws.amazon.com/eks/latest/userguide/clusters.html)
- [EKS API Server Endpoint Access](https://docs.aws.amazon.com/eks/latest/userguide/cluster-endpoint.html)
