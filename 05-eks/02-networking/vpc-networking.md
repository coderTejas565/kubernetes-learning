
# EKS VPC Networking

## 1. Why VPC Networking Matters

Amazon EKS runs its worker Nodes inside an AWS VPC.

A VPC provides an isolated network where we control:
- IP address ranges.
- Subnets.
- Routing.
- Internet connectivity.
- Network security.

A production EKS cluster commonly uses public subnets for internet-facing load balancers and private subnets for worker Nodes.

## 2. VPC and CIDR

A VPC is a logically isolated network in AWS.

CIDR defines the IP address range available inside that network.

Example:

```text
VPC CIDR: 10.0.0.0/16
```

We can divide this address space into smaller subnet ranges.

For example:

```text
VPC: 10.0.0.0/16

Public Subnet A:  10.0.1.0/24
Public Subnet B:  10.0.2.0/24

Private Subnet A: 10.0.11.0/24
Private Subnet B: 10.0.12.0/24
```

Each subnet belongs to one Availability Zone.

Subnets in different Availability Zones help distribute infrastructure and improve availability.

## 3. Public vs Private Subnets

### Public Subnet

A subnet is considered public when its route table has a route to an Internet Gateway.

Example:

```text
0.0.0.0/0 → Internet Gateway
```

Typical resources:
- Internet-facing Application Load Balancer.
- Internet-facing Network Load Balancer, depending on configuration.
- Bastion hosts, when required.

### Private Subnet

A private subnet does not have a direct route to an Internet Gateway.

It may use a NAT Gateway for outbound internet connectivity.

Typical resources:
- EKS worker Nodes.
- Backend Pods.
- Internal services.
- Databases such as RDS.

Important:

A subnet's name doesn't make it public or private. Its route table determines its actual routing behavior.

## 4. Internet Gateway (IGW)

An Internet Gateway enables communication between a VPC and the internet.

A public subnet typically has:

```text
Destination: 0.0.0.0/0
Target: Internet Gateway
```

For an EC2 instance to be directly reachable over IPv4, it also needs an appropriate public IP address and security group rules.

An Internet Gateway alone does not automatically make every resource publicly accessible.

## 5. NAT Gateway

A NAT Gateway allows resources in private subnets to initiate outbound internet connections without allowing unsolicited inbound internet connections.

Example:

A private EKS Node needs to download an external package or contact an internet-hosted service.

Traffic flow:

```text
Private EC2 Node
      |
      v
Private Route Table
      |
      v
NAT Gateway
      |
      v
Internet Gateway
      |
      v
Internet
```

A NAT Gateway is normally placed in a public subnet and has an Elastic IP.

Important:
- NAT Gateway supports outbound connectivity.
- It does not make private Nodes directly reachable from the internet.
- NAT Gateway has hourly and data-processing costs.

For production environments, NAT Gateway placement and availability across Availability Zones need careful planning.

## 6. Route Tables

Route tables determine where network traffic is sent.

Example public route table:

| Destination | Target |
|---|---|
| 10.0.0.0/16 | Local |
| 0.0.0.0/0 | Internet Gateway |

Example private route table:

| Destination | Target |
|---|---|
| 10.0.0.0/16 | Local |
| 0.0.0.0/0 | NAT Gateway |

The local route allows resources inside the VPC to communicate according to applicable network security rules.

## 7. Security Groups vs Network ACLs

Both control network traffic, but they operate differently.

### Security Groups

- Attached to network interfaces and supported resources.
- Stateful.
- Allow rules only.
- Return traffic is automatically permitted for allowed connections.

### Network ACLs

- Applied at the subnet boundary.
- Stateless.
- Support allow and deny rules.
- Require explicit inbound and outbound rules.

Comparison:

| Feature | Security Group | Network ACL |
|---|---|---|
| Scope | Network interface/resource | Subnet |
| Stateful | Yes | No |
| Rules | Allow | Allow and deny |
| Return traffic | Automatically allowed | Must be explicitly allowed |
| Evaluation | All applicable rules | Rules evaluated by number |

In most EKS troubleshooting, start by inspecting security groups and routing before changing Network ACLs.

## 8. Typical Production EKS Architecture

```mermaid
flowchart TB
    Internet((Internet))
    IGW[Internet Gateway]
    NAT[NAT Gateway]

    subgraph VPC["AWS VPC"]
        subgraph Public["Public Subnets"]
            ALB[Application Load Balancer]
            NAT
        end

        subgraph Private["Private Subnets"]
            subgraph AZA["Availability Zone A"]
                N1[EC2 Worker Node]
                P1[Backend Pods]
            end

            subgraph AZB["Availability Zone B"]
                N2[EC2 Worker Node]
                P2[Backend Pods]
            end
        end

        DB[(Private RDS Database)]
    end

    Internet --> IGW
    IGW --> ALB
    ALB --> P1
    ALB --> P2
    N1 --> DB
    N2 --> DB
    N1 --> NAT
    N2 --> NAT
    NAT --> IGW
```

This is a simplified conceptual architecture. Actual routing, target registration, and security group rules must be configured separately.

## 9. Production Considerations

### Availability

Distribute worker Nodes and load balancers across multiple Availability Zones.

A single-AZ dependency can become a failure point.

### Security

- Keep worker Nodes and databases private where possible.
- Restrict inbound traffic.
- Use security group references and least-privilege rules.
- Avoid exposing internal services unnecessarily.

### Cost

- NAT Gateways have ongoing costs.
- Cross-AZ traffic can introduce additional charges.
- Load balancers and data transfer also contribute to infrastructure costs.

### Connectivity

A Pod being Running does not guarantee that it can reach an external service.

Check:
- Route tables.
- Security groups.
- Network ACLs.
- DNS resolution.
- NAT Gateway availability.
- Destination service availability.

## 10. Troubleshooting Commands

Inspect Nodes:

```bash
kubectl get nodes -o wide
```

Inspect Pods and their IPs:

```bash
kubectl get pods -o wide
```

Inspect Pod events:

```bash
kubectl describe pod <pod-name>
```

Inspect Services:

```bash
kubectl get svc
```

Inspect EndpointSlices:

```bash
kubectl get endpointslices
```

These commands show Kubernetes-side information. AWS-side routing and security configuration must be inspected separately through AWS tools or the console.

## 11. Key Takeaways

- VPC provides the network boundary for EKS infrastructure.
- Subnet route tables determine whether a subnet has internet routing.
- Public subnets commonly host internet-facing load balancers.
- Private subnets commonly host worker Nodes and databases.
- Internet Gateway enables VPC internet connectivity.
- NAT Gateway provides outbound connectivity for private resources.
- Security Groups are stateful; Network ACLs are stateless.
- Running Pods can still have connectivity problems due to AWS networking.

## 12. References

- [VPC and Subnets](https://docs.aws.amazon.com/vpc/latest/userguide/configure-your-vpc.html)
- [Internet Gateways](https://docs.aws.amazon.com/vpc/latest/userguide/VPC_Internet_Gateway.html)
- [NAT Gateways](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-nat-gateway.html)
- [Route Tables](https://docs.aws.amazon.com/vpc/latest/userguide/VPC_Route_Tables.html)
- [Security Groups](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html)
- [Network ACLs](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html)
