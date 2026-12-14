
# Load Balancing in Amazon EKS

## 1. Why Do We Need Load Balancing?

Imagine we deploy a backend API with three replicas:

```text
Backend Pod 1
Backend Pod 2
Backend Pod 3
```

Users should access the application through a stable entry point instead of connecting directly to individual Pod IPs.

Load balancing provides:
- A stable application entry point.
- Traffic distribution.
- Health-based target selection.
- HTTP routing and TLS termination, depending on the load balancer.

In EKS, AWS load balancers commonly provide external access to Kubernetes workloads.

## 2. Kubernetes Service Types

Before understanding AWS load balancers, understand the Kubernetes Service types.

### ClusterIP

- Default Service type.
- Exposes an application inside the cluster.
- Not directly accessible from the public internet.

```yaml
apiVersion: v1
kind: Service
metadata:
  name: backend-service
spec:
  type: ClusterIP
  selector:
    app: backend
  ports:
    - port: 80
      targetPort: 3000
```

### NodePort

- Exposes a port on each Node.
- Traffic can reach the Service through a Node IP and allocated port.
- Commonly used as part of instance-target load balancing.

### LoadBalancer

- Requests an external load balancer through the configured Kubernetes cloud integration or controller.
- In EKS, the AWS Load Balancer Controller commonly manages AWS load balancer provisioning for supported resources.

## 3. What Is AWS Load Balancer Controller?

AWS Load Balancer Controller is a Kubernetes controller that watches Kubernetes resources and manages AWS load balancers.

It commonly handles:

- Ingress resources → Application Load Balancer (ALB).
- Services of type LoadBalancer → Network Load Balancer (NLB), depending on configuration.

It also manages related AWS resources such as:
- Target groups.
- Listener rules.
- Health checks.
- Load balancer configuration.

Important:

Ingress is a Kubernetes API resource containing routing rules.

Ingress does not create or operate a load balancer by itself. A controller must implement those rules.

## 4. ALB vs NLB

### Application Load Balancer (ALB)

ALB operates at Layer 7 (Application Layer).

It understands HTTP and HTTPS traffic.

Features:
- Host-based routing.
- Path-based routing.
- TLS termination.
- HTTP-aware routing rules.
- Integration with Kubernetes Ingress.

Example:

```text
api.example.com/users  → Users Service
api.example.com/orders → Orders Service
admin.example.com      → Admin Service
```

Use ALB when you need HTTP/HTTPS routing for web applications and APIs.

### Network Load Balancer (NLB)

NLB primarily operates at Layer 4 (Transport Layer).

It handles TCP, UDP, and supported TLS traffic.

Features:
- High-performance network traffic handling.
- Static IP address support.
- TCP/UDP traffic handling.
- Source IP preservation in supported configurations.

Use NLB when you need network-level traffic distribution, static IP requirements, or non-HTTP workloads.

### Comparison

| Feature | ALB | NLB |
|---|---|---|
| OSI Layer | Layer 7 | Layer 4 |
| Protocol | HTTP/HTTPS | TCP/UDP/TLS |
| Path routing | Yes | No |
| Host routing | Yes | No |
| TLS termination | Yes | Supported |
| Typical use | Web apps and APIs | Network-level traffic |

## 5. Request Flow Through ALB

Imagine a Node.js backend deployed with three replicas.

```mermaid
flowchart TB
    User[Internet User]
    DNS[Route 53 / DNS]
    ALB[Application Load Balancer]
    TG[AWS Target Group]

    subgraph EKS["EKS Cluster"]
        SVC[Kubernetes Service]
        P1[Backend Pod 1]
        P2[Backend Pod 2]
        P3[Backend Pod 3]
    end

    User --> DNS
    DNS --> ALB
    ALB --> TG
    TG --> P1
    TG --> P2
    TG --> P3
```

This is a simplified Pod IP target flow.

The controller can configure target groups to register Pod IPs directly.

Another supported mode uses Node targets and NodePorts. The actual traffic path depends on the controller's target type and Service configuration.

## 6. Example Ingress

An Ingress can define host and path-based routing.

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: backend-ingress
  namespace: default
  annotations:
    alb.ingress.kubernetes.io/scheme: internet-facing
    alb.ingress.kubernetes.io/target-type: ip
spec:
  ingressClassName: alb
  rules:
    - host: api.example.com
      http:
        paths:
          - path: /api
            pathType: Prefix
            backend:
              service:
                name: backend-service
                port:
                  number: 80
```

This example assumes:
- AWS Load Balancer Controller is installed.
- Its IAM permissions are configured.
- The referenced Service exists.
- The selected subnets and security groups are suitable.
- DNS is configured separately.

The annotation `target-type: ip` tells the controller to register Pod IPs as targets.

## 7. ALB 503: Production Troubleshooting

Imagine users report:

```text
HTTP 503 Service Unavailable
```

An ALB can return 503 when it has no healthy registered targets available for the request.

Possible causes:

- Backend Pods are not Ready.
- Service selector doesn't match Pod labels.
- Target group has no registered targets.
- Health check path or port is incorrect.
- Security groups block health check traffic.
- Target registration or networking is incorrect.

### Investigation workflow

Step 1: Check Pods.

```bash
kubectl get pods -o wide
```

Step 2: Check Service.

```bash
kubectl get svc
```

Step 3: Check EndpointSlices.

```bash
kubectl get endpointslices
```

Step 4: Inspect Ingress.

```bash
kubectl describe ingress backend-ingress
```

Step 5: Inspect target group health in AWS.

Check:
- Registered targets.
- Target health status.
- Health check path.
- Health check port.
- Security group configuration.

Don't immediately restart Pods. Find where the traffic path breaks.

## 8. Production Considerations

- Use private worker Nodes where practical.
- Use an internet-facing ALB only when public access is required.
- Configure TLS certificates and HTTPS listeners.
- Configure health checks correctly.
- Keep security group permissions restrictive.
- Configure DNS separately.
- Understand ALB/NLB cost and cross-AZ data transfer.
- Ensure target registration mode matches the Service and network configuration.

## 9. Key Takeaways

- ClusterIP exposes Services internally.
- NodePort exposes a Service through Node ports.
- LoadBalancer requests external load balancing.
- AWS Load Balancer Controller manages AWS load balancers from Kubernetes resources.
- ALB is suitable for HTTP/HTTPS routing.
- NLB is suitable for Layer 4 traffic.
- Ingress defines routing rules; a controller implements them.
- ALB 503 troubleshooting should start with target health and backend readiness.

## 10. References

- [AWS Load Balancer Controller](https://docs.aws.amazon.com/eks/latest/userguide/aws-load-balancer-controller.html)
- [ALB Ingress Annotations](https://kubernetes-sigs.github.io/aws-load-balancer-controller/latest/guide/ingress/annotations/)
- [Kubernetes Services](https://kubernetes.io/docs/concepts/services-networking/service/)
- [Kubernetes Ingress](https://kubernetes.io/docs/concepts/services-networking/ingress/)
- [AWS Application Load Balancer](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/introduction.html)
- [AWS Network Load Balancer](https://docs.aws.amazon.com/elasticloadbalancing/latest/network/introduction.html)
