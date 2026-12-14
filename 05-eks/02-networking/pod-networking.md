
# EKS Pod Networking

## 1. Overview

Kubernetes needs a networking model where Pods can communicate with other Pods and services.

In Amazon EKS, the default networking solution for EC2-based Nodes is the Amazon VPC CNI plugin.

Unlike some overlay networking solutions, the VPC CNI assigns VPC network addresses to Pods.

This allows Pods to receive IP addresses that are routable within the VPC, subject to routing and security configuration.

## 2. What Is Amazon VPC CNI?

CNI stands for Container Network Interface.

It defines how container networking is configured.

Amazon VPC CNI is responsible for:
- Assigning IP addresses to Pods.
- Configuring Pod network interfaces.
- Managing ENIs and available IP addresses on Nodes.
- Enabling Pod communication through the VPC network.

The primary component runs as the `aws-node` DaemonSet in the `kube-system` namespace.

Inspect it:

```bash
kubectl get daemonset aws-node -n kube-system
```

Inspect its Pods:

```bash
kubectl get pods -n kube-system -l k8s-app=aws-node
```

These commands are for an EKS cluster. They won't show the AWS VPC CNI in your existing kind cluster.

## 3. How Does a Pod Get an IP Address?

Every EC2 worker Node has network interfaces called ENIs (Elastic Network Interfaces).

An ENI can have:
- A primary private IP address.
- Additional secondary private IP addresses.

The VPC CNI manages available network interfaces and IP addresses on the Node.

Simplified flow:

```mermaid
flowchart TB
    Scheduler[Kubernetes Scheduler]
    Kubelet[Kubelet on Worker Node]
    CNI[Amazon VPC CNI]
    ENI[Elastic Network Interface]
    IP[Available VPC IP Address]
    Pod[New Pod]

    Scheduler --> Kubelet
    Kubelet --> CNI
    CNI --> ENI
    ENI --> IP
    IP --> Pod
```

Conceptually:

1. Kubernetes schedules a Pod onto a Node.
2. Kubelet asks the container runtime to create the Pod sandbox.
3. The runtime invokes the configured CNI plugin.
4. VPC CNI configures networking and assigns an available IP address.
5. The Pod becomes network-configured and can start its application containers.

The actual allocation process can involve pre-allocated IP addresses and warm pools maintained by the VPC CNI.

## 4. Understanding ENIs and Pod IPs

Example:

```text
Worker Node
Private IP: 10.0.11.10

ENI:
  Primary IP:   10.0.11.10
  Secondary IP: 10.0.11.11
  Secondary IP: 10.0.11.12
  Secondary IP: 10.0.11.13

Pods:
  Pod A → 10.0.11.11
  Pod B → 10.0.11.12
  Pod C → 10.0.11.13
```

This is a simplified illustration of secondary-IP mode.

The actual number of Pods supported per Node depends on:
- EC2 instance type.
- ENI limits.
- IP addresses supported per ENI.
- CNI configuration.
- Available subnet IP addresses.

## 5. Why Can Pod IP Exhaustion Happen?

Imagine a backend application that normally runs 5 replicas.

Traffic increases, and HPA attempts to scale it to 30 replicas.

However, the subnet has very few free IP addresses.

The VPC CNI cannot allocate enough IP addresses for new Pods.

Result:

- Some Pods may remain Pending.
- Pod networking setup can fail.
- Application capacity cannot increase as expected.

Important:

Having enough CPU and memory does not guarantee that Kubernetes can schedule and start more Pods.

Networking capacity is another resource that must be planned.

## 6. How to Prevent IP Exhaustion

### Plan VPC and Subnet CIDRs

Choose address ranges that support expected Node and Pod growth.

Small subnet ranges can become a scaling bottleneck.

### Choose Instance Types Carefully

Different EC2 instance types support different ENI and IP address limits.

Those limits affect the number of Pods that can run on a Node.

### Understand CNI Configuration

VPC CNI supports configuration options such as:

- `WARM_ENI_TARGET`
- `WARM_IP_TARGET`
- `MINIMUM_IP_TARGET`
- Prefix delegation

These settings influence how the CNI maintains available IP addresses.

Don't change them blindly. Understand their impact on IP consumption and allocation behavior.

### Consider Prefix Delegation

Prefix delegation allows the VPC CNI to allocate prefixes of IP addresses rather than managing only individual secondary IP addresses.

It can improve IP allocation efficiency and Pod density on supported instance types and subnet configurations.

However, subnet CIDR capacity and compatibility still matter.

## 7. Troubleshooting Pod Networking

Inspect the VPC CNI DaemonSet:

```bash
kubectl get daemonset aws-node -n kube-system
```

Inspect CNI Pods:

```bash
kubectl get pods -n kube-system -l k8s-app=aws-node
```

Inspect CNI logs:

```bash
kubectl logs -n kube-system -l k8s-app=aws-node --all-containers=true
```

Inspect a Pending Pod:

```bash
kubectl describe pod <pod-name>
```

Inspect Node capacity and allocatable resources:

```bash
kubectl describe node <node-name>
```

Check:
- Available subnet IP addresses.
- ENI and IP limits for the instance type.
- VPC CNI logs and permissions.
- CNI configuration.
- Pod scheduling events.

## 8. Production Scenario

Imagine:

- HPA increases backend replicas from 5 to 20.
- Nodes have sufficient CPU and memory.
- New Pods remain Pending.
- Events indicate network setup or IP allocation failures.

A developer might initially increase Node capacity.

But adding Nodes alone may not solve the issue if the subnet itself has insufficient IP addresses.

The correct investigation is:

1. Check Pod events.
2. Inspect VPC CNI logs.
3. Check available subnet IPs.
4. Inspect Node ENI/IP capacity.
5. Review CNI configuration.
6. Expand or redesign network capacity if necessary.

## 9. Key Takeaways

- Amazon VPC CNI is the default networking plugin for EC2-based EKS Nodes.
- Pods receive VPC network IP addresses.
- ENIs provide the network interfaces used by worker Nodes.
- Pod density depends on instance and networking limits.
- Subnet IP exhaustion can prevent Pods from starting.
- CPU and memory are not the only scaling constraints.
- Network capacity must be considered during infrastructure planning.

## 10. References

- [Amazon VPC CNI](https://docs.aws.amazon.com/eks/latest/userguide/managing-vpc-cni.html)
- [EKS Best Practices: Networking](https://docs.aws.amazon.com/eks/latest/best-practices/networking.html)
- [VPC CNI GitHub Repository](https://github.com/aws/amazon-vpc-cni-k8s)
