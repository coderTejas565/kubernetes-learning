
# EKS Production Troubleshooting Scenarios

## 1. Introduction

In production, Kubernetes problems don't always originate inside Kubernetes.

An application may be healthy at the container level but still fail because of:

- AWS networking.
- IAM permissions.
- Storage provisioning.
- Insufficient compute capacity.
- Load balancer configuration.
- Scheduling constraints.

The goal of troubleshooting is to identify the failing layer before making changes.

## 2. A Systematic Troubleshooting Workflow

Follow this order:

1. Observe the failure.
2. Identify the affected resource.
3. Collect Kubernetes events and logs.
4. Identify the infrastructure dependency.
5. Find the root cause.
6. Apply the smallest safe fix.
7. Verify recovery.
8. Monitor for recurrence.

Useful first commands:

```bash
kubectl get pods -A
kubectl get nodes
kubectl get events -A --sort-by=.lastTimestamp
kubectl get deployments -A
kubectl get services -A
```

Don't restart everything immediately. Preserve evidence.

## 3. Scenario 1: Pods Stuck in Pending

### Symptoms

```text
NAME              READY   STATUS
backend-abc123    0/1     Pending
backend-def456    0/1     Pending
```

### Possible causes

- Insufficient CPU or memory.
- Node selector or affinity mismatch.
- Node taints without matching tolerations.
- Node Group maximum capacity reached.
- VPC CNI IP exhaustion.
- Storage volume topology constraints.

### Investigation

```bash
kubectl get pods -o wide
kubectl describe pod <pod-name>
kubectl get nodes
kubectl describe nodes
```

Check Pod events for messages such as:

```text
Insufficient cpu
Insufficient memory
node(s) had untolerated taint
```

For EKS networking issues, inspect the VPC CNI:

```bash
kubectl get pods -n kube-system -l k8s-app=aws-node
kubectl logs -n kube-system -l k8s-app=aws-node --all-containers=true
```

### Resolution

The fix depends on the actual cause:

- Add suitable Node capacity.
- Adjust resource requests.
- Correct scheduling constraints.
- Increase subnet IP capacity or review CNI configuration.
- Fix storage topology or provisioning.

Adding Nodes won't necessarily fix subnet IP exhaustion or incompatible scheduling constraints.

## 4. Scenario 2: ALB Returns HTTP 503

### Symptoms

The application is reachable through DNS, but users receive:

```text
HTTP 503 Service Unavailable
```

### Possible causes

- No healthy targets.
- Backend Pods aren't Ready.
- Incorrect Service selector.
- Incorrect target port.
- Failed target group health checks.
- Security group or routing problems.

### Investigation

```bash
kubectl get pods -o wide
kubectl get services
kubectl get endpointslices
kubectl describe ingress <ingress-name>
```

Then inspect the AWS target group:

- Are targets registered?
- Are targets healthy?
- Is the health check path correct?
- Is the health check port correct?
- Are security groups allowing the required traffic?

### Resolution

Fix the failing layer:

- Correct Pod readiness.
- Fix Service selectors.
- Correct health check configuration.
- Fix target registration or network permissions.

Don't assume that an active ALB means the backend is healthy.

## 5. Scenario 3: PVC Stuck in Pending

### Symptoms

```text
NAME                STATUS
database-storage    Pending
```

### Possible causes

- Incorrect StorageClass.
- CSI driver unavailable.
- Missing IAM permissions.
- Insufficient storage quota.
- Availability Zone mismatch.
- Volume provisioning failure.

### Investigation

```bash
kubectl get pvc
kubectl describe pvc <pvc-name>
kubectl get pv
kubectl get storageclass
kubectl get pods -n kube-system
```

Inspect CSI driver logs and Kubernetes events.

For EBS, check:
- EBS CSI driver health.
- Required IAM permissions.
- StorageClass parameters.
- Availability Zone compatibility.
- EBS volume limits and quotas.

### Resolution

Fix the StorageClass, CSI driver, IAM configuration, or topology constraint responsible for the failure.

A PVC remaining Pending with `WaitForFirstConsumer` can be normal until a consuming Pod is scheduled.

## 6. Scenario 4: Pod Cannot Get a VPC IP Address

### Symptoms

- Pod networking setup fails.
- Pods remain in a non-running state.
- Events or CNI logs report IP allocation failures.

### Possible causes

- Subnet IP exhaustion.
- ENI limits reached.
- Instance type Pod capacity reached.
- Incorrect VPC CNI configuration.
- Missing CNI permissions.

### Investigation

```bash
kubectl get pods -n kube-system -l k8s-app=aws-node
kubectl logs -n kube-system -l k8s-app=aws-node --all-containers=true
kubectl describe pod <pod-name>
kubectl describe node <node-name>
```

Inspect AWS-side infrastructure:

- Available subnet IP addresses.
- EC2 instance ENI limits.
- Secondary IP allocation.
- Prefix delegation configuration.
- CNI IAM permissions.

### Resolution

Depending on the cause:

- Expand or redesign subnet CIDR capacity.
- Use suitable EC2 instance types.
- Review VPC CNI settings.
- Enable prefix delegation where appropriate.
- Fix missing IAM permissions.

Adding more Nodes without checking subnet capacity can make the problem worse.

## 7. Scenario 5: S3 AccessDenied

### Symptoms

The backend runs successfully but receives:

```text
AccessDenied
```

when accessing S3.

### Possible causes

- Incorrect workload ServiceAccount.
- Missing Pod Identity association.
- Incorrect IRSA annotation.
- IAM trust policy mismatch.
- Missing S3 permissions.
- Bucket policy restrictions.
- KMS permissions missing for encrypted objects.

### Investigation

Inspect the Pod:

```bash
kubectl get pod <pod-name> -o yaml
```

Inspect the ServiceAccount:

```bash
kubectl get serviceaccount <service-account-name> -o yaml
```

From an authorized workload environment:

```bash
aws sts get-caller-identity
```

Verify that the returned identity is the expected workload role.

Then inspect IAM policies, trust configuration, bucket policies, and KMS permissions.

### Resolution

- Correct the workload identity association.
- Fix the IAM trust relationship.
- Grant only the required S3 actions.
- Correct bucket or KMS permissions.

Never solve this by adding broad permissions to the worker Node role.

## 8. Scenario 6: Nodes Don't Scale

### Symptoms

HPA increases replicas, but some Pods remain Pending.

The existing Nodes don't have sufficient capacity.

### Possible causes

- Cluster Autoscaler isn't running correctly.
- Node Group maximum size reached.
- Missing IAM permissions.
- Karpenter constraints prevent provisioning.
- No suitable EC2 capacity available.

### Investigation

```bash
kubectl get hpa
kubectl get pods
kubectl get nodes
kubectl describe pod <pending-pod-name>
```

Inspect the Cluster Autoscaler or Karpenter controller logs.

For Cluster Autoscaler, verify:
- Node Group discovery configuration.
- Auto Scaling Group limits.
- IAM permissions.

For Karpenter, verify:
- NodePool requirements.
- EC2NodeClass configuration.
- IAM permissions.
- Subnet and security group discovery.
- Available instance capacity.

### Resolution

Correct the scaling configuration or provide compatible infrastructure capacity.

Remember that HPA scales Pods; it doesn't provision EC2 Nodes.

## 9. Troubleshooting Reference Table

| Symptom | First Investigation | Likely Layer |
|---|---|---|
| Pods Pending | `kubectl describe pod` | Scheduling / capacity |
| ALB 503 | Target group health | Load balancing |
| PVC Pending | `kubectl describe pvc` | Storage / CSI |
| Pod IP failure | VPC CNI logs | Networking |
| S3 AccessDenied | `aws sts get-caller-identity` | IAM |
| Nodes don't scale | Autoscaler logs | Infrastructure scaling |

## 10. Production Troubleshooting Principles

### Collect evidence first

Use logs, events, metrics, and resource descriptions.

### Identify the failing layer

Don't assume every issue is a Kubernetes issue.

### Avoid broad permission changes

Fix the specific IAM permission or trust relationship that is missing.

### Understand dependencies

Pod scheduling can depend on:
- Compute capacity.
- Network IP availability.
- Storage topology.
- Node labels and taints.

### Verify recovery

After fixing an issue:
- Confirm Pods are Ready.
- Confirm Services have endpoints.
- Confirm load balancer targets are healthy.
- Confirm application requests succeed.
- Monitor for recurrence.

## 11. Key Takeaways

- Production troubleshooting requires understanding both Kubernetes and AWS.
- Pending Pods can be caused by compute, networking, storage, or scheduling.
- ALB 503 requires checking target health and backend readiness.
- PVC failures require investigating CSI and storage configuration.
- S3 AccessDenied requires checking workload identity and IAM.
- Node scaling depends on the configured infrastructure provisioner.
- Always investigate before applying a fix.

## 12. References

- [EKS Troubleshooting](https://docs.aws.amazon.com/eks/latest/userguide/troubleshooting.html)
- [EKS Best Practices](https://docs.aws.amazon.com/eks/latest/best-practices/introduction.html)
- [Kubernetes Debugging Applications](https://kubernetes.io/docs/tasks/debug/debug-application/)
- [Kubernetes Debugging Nodes](https://kubernetes.io/docs/tasks/debug/debug-cluster/)
