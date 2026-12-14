
# Autoscaling in Amazon EKS

## 1. Why Do We Need Autoscaling?

Imagine a backend application running with 3 replicas.

During normal traffic:

```text
Backend Pods: 3
Worker Nodes: 2
```

A sudden traffic spike increases CPU utilization.

Kubernetes needs more application replicas to handle the load.

However, increasing Pod replicas does not automatically increase the number of EC2 worker Nodes.

EKS production environments need two levels of scaling:

1. Pod-level scaling.
2. Node-level scaling.

## 2. Horizontal Pod Autoscaler (HPA)

HPA automatically adjusts the number of Pod replicas based on observed metrics.

Common metrics:
- CPU utilization.
- Memory utilization.
- Custom application metrics.
- External metrics.

Example:

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: backend-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: backend
  minReplicas: 2
  maxReplicas: 10
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 60
```

This HPA targets an average CPU utilization of 60% of the CPU requests.

### How it works

1. HPA periodically checks the configured metrics.
2. It compares current utilization with the target.
3. It calculates the desired replica count.
4. It updates the Deployment's desired replicas.
5. The Deployment controller creates or removes Pods.

Simplified formula:

```text
Desired Replicas =
ceil(
  Current Replicas × Current Metric / Target Metric
)
```

Example:

```text
Current replicas: 4
Current CPU utilization: 90%
Target CPU utilization: 60%

Desired replicas =
ceil(4 × 90 / 60)

Desired replicas = 6
```

HPA scales Pods, not Nodes.

## 3. Cluster Autoscaler

Cluster Autoscaler adjusts the size of configured Node Groups.

It watches for Pods that cannot be scheduled because available Nodes don't have sufficient resources or meet scheduling requirements.

Example:

```text
HPA increases replicas from 3 to 10.

Existing Nodes:
- Node 1: insufficient free CPU
- Node 2: insufficient free CPU

New Pods:
- 7 Pending Pods

Cluster Autoscaler:
- Detects unschedulable Pods.
- Requests additional Node capacity.
- Existing Node Group scales up.
- New Nodes join the cluster.
- Scheduler places Pods on available Nodes.
```

Cluster Autoscaler works with supported infrastructure scaling groups, such as EC2 Auto Scaling Groups behind Managed Node Groups.

### Scale-down

Cluster Autoscaler can also remove underutilized Nodes when workloads can be safely rescheduled elsewhere.

It must consider scheduling constraints, Pod disruption budgets, and other eviction restrictions.

## 4. Karpenter

Karpenter is a Kubernetes Node provisioning and lifecycle management system.

It observes unschedulable Pods and provisions suitable compute capacity based on configured constraints.

Instead of only adjusting a fixed Node Group size, Karpenter can choose from a range of suitable EC2 instance types and capacity options.

### Architecture

```mermaid
flowchart TB
    Scheduler[Kubernetes Scheduler]
    Pending[Unschedulable Pods]
    Karpenter[Karpenter Controller]
    NodePool[NodePool Constraints]
    EC2NodeClass[EC2NodeClass]
    EC2[New EC2 Capacity]
    Pods[Pods Scheduled]

    Scheduler --> Pending
    Pending --> Karpenter
    Karpenter --> NodePool
    Karpenter --> EC2NodeClass
    NodePool --> EC2
    EC2NodeClass --> EC2
    EC2 --> Pods
```

### Important concepts

NodePool:

Defines scheduling and capacity constraints such as:
- Allowed instance families.
- CPU architecture.
- Capacity type.
- Resource limits.
- Node requirements.

EC2NodeClass:

Defines AWS-specific infrastructure configuration such as:
- AMI selection.
- Subnets.
- Security groups.
- IAM instance profile or role configuration, depending on the setup.

### Additional capabilities

Karpenter can:
- Provision Nodes based on pending workloads.
- Select suitable instance types.
- Consolidate underutilized Nodes.
- Replace Nodes when required by disruption or maintenance workflows.

Karpenter requires appropriate IAM permissions and AWS infrastructure configuration.

It is not automatically installed in every EKS cluster.

## 5. HPA vs Cluster Autoscaler vs Karpenter

| Feature | HPA | Cluster Autoscaler | Karpenter |
|---|---|---|---|
| Scaling target | Pods | Nodes | Nodes |
| Main trigger | Metrics | Unschedulable Pods and scale-down conditions | Unschedulable Pods and provisioning constraints |
| Changes replicas | Yes | No | No |
| Adds EC2 capacity | No | Through configured Node Groups | Provisions suitable EC2 capacity |
| Removes capacity | Removes Pods through replica changes | Yes | Yes |
| Main responsibility | Application capacity | Node Group capacity | Dynamic Node provisioning |

These tools solve different problems and can work together.

## 6. Complete Scaling Workflow

Imagine an API receives a large traffic spike.

```mermaid
flowchart TB
    Traffic[Traffic Increases]
    Metrics[CPU Utilization Increases]
    HPA[HPA]
    Pods[More Pod Replicas]
    Scheduler[Kubernetes Scheduler]
    Pending[Pods Remain Pending]
    CA[Cluster Autoscaler or Karpenter]
    Nodes[Additional Node Capacity]
    Running[Pods Become Running]

    Traffic --> Metrics
    Metrics --> HPA
    HPA --> Pods
    Pods --> Scheduler
    Scheduler --> Pending
    Pending --> CA
    CA --> Nodes
    Nodes --> Running
```

The sequence:

1. Traffic increases.
2. Application metrics increase.
3. HPA requests more Pod replicas.
4. Scheduler attempts to place the new Pods.
5. Some Pods remain Pending because capacity is insufficient.
6. Cluster Autoscaler or Karpenter provides additional Node capacity.
7. New Nodes join the cluster.
8. Scheduler places the Pending Pods.

Important:

This is a simplified sequence. Pod scheduling and Node provisioning can overlap, and Node scaling is not triggered by every Pending Pod. The cause must be something the provisioner can resolve.

## 7. EKS Auto Mode

EKS Auto Mode provides an integrated way to manage parts of the EKS infrastructure lifecycle.

It includes capabilities for compute provisioning, networking, load balancing, and storage management.

It uses Karpenter-derived technology for compute scaling.

Important:

EKS Auto Mode is not the same as installing a standalone Karpenter controller into a conventional EKS cluster.

Choose between Auto Mode and independently managed components based on operational requirements, control, compatibility, and cost.

## 8. Common Scaling Problems

### Problem 1: HPA doesn't scale

Possible causes:
- Metrics Server or metrics API unavailable.
- CPU requests not configured.
- Metrics are missing.
- HPA target configuration is incorrect.

### Problem 2: Pods remain Pending

Possible causes:
- Insufficient CPU or memory.
- Node taints or affinity constraints.
- No compatible instance capacity.
- Maximum Node Group size reached.
- VPC CNI cannot allocate Pod IPs.
- Storage topology constraints.

### Problem 3: Nodes don't scale

Possible causes:
- Cluster Autoscaler configuration is incorrect.
- Node Group maximum size reached.
- Karpenter NodePool constraints are too restrictive.
- IAM permissions are missing.
- No suitable EC2 capacity is available.

### Problem 4: Scaling is too slow

Possible causes:
- Metrics collection delay.
- HPA stabilization settings.
- EC2 instance launch time.
- Node bootstrap and registration time.
- Container image pull time.
- Application startup and readiness time.

Autoscaling is not instantaneous. Applications should also use sensible resource requests, startup behavior, and readiness probes.

## 9. Production Considerations

- Configure realistic CPU and memory requests.
- Set appropriate HPA minimum and maximum replicas.
- Ensure Node capacity can support expected workloads.
- Plan VPC subnet IP capacity.
- Understand PodDisruptionBudgets and scheduling constraints.
- Monitor Pending Pods and Node provisioning.
- Consider EC2 availability and cost.
- Use scale-down policies that don't disrupt critical workloads.

Remember:

More Nodes do not automatically solve every Pending Pod. The actual scheduling constraint must be understood first.

## 10. Key Takeaways

- HPA scales application Pods.
- Cluster Autoscaler adjusts configured Node Groups.
- Karpenter provisions suitable Node capacity dynamically.
- EKS Auto Mode integrates several infrastructure management capabilities.
- Pod and Node scaling are complementary.
- CPU, memory, networking, storage, and scheduling constraints all affect scaling.
- Production autoscaling requires observability and capacity planning.

## 11. References

- [Horizontal Pod Autoscaling](https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/)
- [EKS Cluster Autoscaler](https://docs.aws.amazon.com/eks/latest/best-practices/cas.html)
- [Karpenter on EKS](https://docs.aws.amazon.com/eks/latest/best-practices/karpenter.html)
- [Karpenter Documentation](https://karpenter.sh/docs/)
- [EKS Auto Mode](https://docs.aws.amazon.com/eks/latest/userguide/automode.html)
