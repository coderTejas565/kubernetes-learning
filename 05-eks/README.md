
# AWS EKS — Managed Kubernetes

This section documents my learning of Amazon Elastic Kubernetes Service (EKS), focusing on how Kubernetes operates in a managed cloud environment.

The goal is to understand the infrastructure, networking, identity, storage, scaling, and troubleshooting concepts required to operate Kubernetes workloads in production.

> Learning scope: Architecture and configuration concepts. No AWS infrastructure was provisioned during this learning phase.

## Topics Covered

### 1. EKS Architecture

- [EKS Architecture](01-architecture/eks-architecture.md)
- [Compute Options](01-architecture/compute-options.md)

### 2. Networking

- [VPC Networking](02-networking/vpc-networking.md)
- [Pod Networking](02-networking/pod-networking.md)

### 3. Identity and Access Management

- [IAM vs Kubernetes RBAC](03-identity/iam-vs-rbac.md)
- [Workload Identity: Pod Identity and IRSA](03-identity/workload-identity.md)

### 4. Traffic Management and Storage

- [Load Balancing: ALB, NLB and Ingress](04-traffic-and-storage/load-balancing.md)
- [Storage: EBS, EFS and S3](04-traffic-and-storage/storage.md)

### 5. Autoscaling

- [HPA, Cluster Autoscaler and Karpenter](05-autoscaling/autoscaling.md)

### 6. Production Troubleshooting

- [EKS Production Scenarios](06-troubleshooting/production-scenarios.md)

## Key Architecture Concepts

| Component | Responsibility |
|---|---|
| EKS Control Plane | Runs and manages Kubernetes control-plane components |
| EC2 Worker Nodes | Provide compute capacity for workloads |
| VPC | Provides network isolation and connectivity |
| VPC CNI | Assigns VPC IP addresses to Pods |
| IAM | Controls access to AWS resources |
| Kubernetes RBAC | Controls access to Kubernetes resources |
| AWS Load Balancer Controller | Provisions and configures AWS load balancers |
| CSI Drivers | Connect Kubernetes storage to external storage systems |
| HPA | Scales application Pods |
| Cluster Autoscaler | Adjusts existing Node Group capacity |
| Karpenter | Provisions and manages compute capacity |

## Important Learning Takeaways

- Managed Kubernetes reduces control-plane operational responsibility, but infrastructure decisions still matter.
- Pod networking and subnet IP capacity are important parts of cluster planning.
- Kubernetes RBAC and AWS IAM solve different authorization problems.
- Workloads should use temporary AWS credentials instead of hardcoded access keys.
- Application scaling and infrastructure scaling are separate concerns.
- Production troubleshooting requires investigating both Kubernetes and AWS infrastructure.

## Practical Experience

Local Kubernetes hands-on experience was completed using:

- Docker Desktop
- WSL2
- kind
- kubectl
- Node.js and Express

The EKS section focuses on architecture, configuration examples, and production reasoning. Actual AWS deployment will be a separate hands-on exercise.
