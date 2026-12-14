
# EKS Compute Options

## 1. Overview

Amazon EKS supports different compute options for running Kubernetes Pods.

The main options are:

1. Managed Node Groups
2. Self-managed Nodes
3. AWS Fargate

The difference is how much responsibility we have for provisioning, managing, and maintaining the compute infrastructure.

## 2. Managed Node Groups

Managed Node Groups provide EC2 worker Nodes managed through EKS.

AWS helps manage the Node Group lifecycle, including provisioning and updating Nodes.

However, we still choose the instance types, scaling configuration, and workload requirements.

### Architecture

```mermaid
flowchart TB
    EKS[EKS Cluster]
    MNG[Managed Node Group]
    ASG[EC2 Auto Scaling Group]

    subgraph EC2["EC2 Worker Nodes"]
        N1[Node 1]
        N2[Node 2]
        N3[Node 3]
    end

    subgraph PODS["Application Workloads"]
        P1[Backend Pod]
        P2[Worker Pod]
        P3[API Pod]
    end

    EKS --> MNG
    MNG --> ASG
    ASG --> N1
    ASG --> N2
    ASG --> N3
    N1 --> P1
    N2 --> P2
    N3 --> P3
```

### Responsibilities

AWS handles:
- Managed Node Group lifecycle integration.
- Node provisioning through the configured infrastructure.
- Managed update and replacement workflows.

User handles:
- Instance type selection.
- Minimum, maximum, and desired capacity.
- Node labels, taints, and workload scheduling.
- Application resource requirements.
- IAM and networking configuration.

### When to use

Managed Node Groups are a good default when we want EC2-based Kubernetes workloads without managing every Node lifecycle operation ourselves.

## 3. Self-managed Nodes

Self-managed Nodes are EC2 instances that we provision and manage ourselves.

We are responsible for configuring and maintaining the worker infrastructure.

### Responsibilities

User handles:
- EC2 provisioning.
- Auto Scaling Group configuration, if used.
- Node bootstrap and cluster joining.
- AMI updates and Node replacement.
- Scaling and lifecycle automation.
- Node security and maintenance.

### When to use

Self-managed Nodes can be useful when we need more control over the Node lifecycle or have specialized infrastructure requirements.

The additional flexibility also increases operational responsibility.

## 4. AWS Fargate

AWS Fargate provides serverless compute for eligible Kubernetes Pods.

We don't manage EC2 worker Nodes directly.

AWS provisions and manages the underlying compute infrastructure for the selected Pods.

### Architecture

```mermaid
flowchart TB
    EKS[EKS Cluster]
    FP[Fargate Profile]
    F1[Fargate Compute]
    P1[Backend Pod]
    F2[Fargate Compute]
    P2[Worker Pod]

    EKS --> FP
    FP --> F1
    FP --> F2
    F1 --> P1
    F2 --> P2
```

### How it works

1. We define a Fargate profile.
2. The profile selects Pods using namespace and label selectors.
3. Eligible Pods are scheduled onto Fargate.
4. AWS manages the underlying compute infrastructure.

### Limitations

Fargate has different capabilities and constraints compared with EC2 worker Nodes.

For example:
- We don't manage the underlying EC2 Nodes.
- DaemonSets aren't supported on Fargate.
- Privileged containers aren't supported.
- Workload compatibility and storage options need to be checked before choosing Fargate.

### When to use

Fargate is useful when we want to run eligible workloads without managing worker Nodes directly.

## 5. Comparison

| Feature | Managed Node Groups | Self-managed Nodes | Fargate |
|---|---|---|---|
| Compute | EC2 | EC2 | Serverless compute |
| Node lifecycle | AWS-managed integration | User-managed | AWS-managed |
| Instance selection | User | User | AWS determines underlying capacity |
| Node access | Yes | Yes | No direct Node management |
| Operational effort | Medium | High | Lower Node-management effort |
| DaemonSets | Supported | Supported | Not supported |
| Customization | High | Highest | More limited |

## 6. Which One Should We Choose?

For a typical backend application:

- Managed Node Groups are a strong starting point.
- Self-managed Nodes are useful when greater infrastructure control is required.
- Fargate is useful for eligible workloads where Node management isn't desired.

The right choice depends on workload compatibility, cost, security, operational requirements, and infrastructure needs.

## 7. Key Takeaways

- Managed Node Groups simplify EC2 Node lifecycle management.
- Self-managed Nodes give us more control but require more operational effort.
- Fargate removes direct worker Node management for eligible Pods.
- Compute selection affects scheduling, networking, storage, and operational design.

## 8. References

- [EKS Managed Node Groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html)
- [Self-managed Nodes](https://docs.aws.amazon.com/eks/latest/userguide/worker.html)
- [AWS Fargate on EKS](https://docs.aws.amazon.com/eks/latest/userguide/fargate.html)
