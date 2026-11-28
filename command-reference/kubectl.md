# kubectl Command Reference

## 1. Cluster Information

| Command | Purpose |
|---|---|
| `kubectl cluster-info` | Display cluster control-plane information |
| `kubectl get nodes` | List cluster nodes |
| `kubectl get nodes -o wide` | Show additional node details |
| `kubectl describe node <node-name>` | Inspect node configuration, conditions, capacity and events |
| `kubectl config get-contexts` | List available Kubernetes contexts |
| `kubectl config current-context` | Display the active context |

## 2. Pod Inspection

| Command | Purpose |
|---|---|
| `kubectl get pods` | List Pods in the current namespace |
| `kubectl get pods -A` | List Pods across all namespaces |
| `kubectl get pods -n kube-system` | List Pods in kube-system |
| `kubectl get pods -o wide` | Show additional Pod details, including node and IP |
| `kubectl get pods --show-labels` | Display Pod labels |
| `kubectl describe pod <pod-name>` | Inspect Pod configuration, status and events |
| `kubectl get pod <pod-name> -o yaml` | Display the complete Pod resource definition |

## 3. Resource Management

| Command | Purpose |
|---|---|
| `kubectl apply -f <file.yaml>` | Create or update resources from a manifest |
| `kubectl delete -f <file.yaml>` | Delete resources defined in a manifest |
| `kubectl delete pod <pod-name>` | Delete a specific Pod |
| `kubectl get all` | Display common resource types in the current namespace |

## 4. Logs and Application Access

| Command | Purpose |
|---|---|
| `kubectl logs <pod-name>` | View container logs |
| `kubectl logs <pod-name> -f` | Follow container logs |
| `kubectl logs <pod-name> --previous` | View logs from the previous container instance |
| `kubectl exec -it <pod-name> -- sh` | Open an interactive shell inside a container |
| `kubectl exec <pod-name> -- <command>` | Execute a command inside a container |
| `kubectl exec <pod-name> -- printenv` | Display environment variables inside a container |
| `kubectl exec <pod-name> -- printenv <variable-name>` | Display a specific environment variable |
| `kubectl port-forward pod/<pod-name> 8080:80` | Forward local port 8080 to Pod port 80 |

## 5. Services and Networking

### Service inspection

| Command | Purpose |
|---|---|
| `kubectl get services` | List Services in the current namespace |
| `kubectl get svc -A` | List Services across all namespaces |
| `kubectl describe service <service-name>` | Inspect Service type, selector, ports and endpoints |
| `kubectl get service <service-name> -o yaml` | Display the complete Service definition |
| `kubectl get endpointslices` | List EndpointSlices |
| `kubectl get endpointslices -l kubernetes.io/service-name=<service-name> -o wide` | Inspect EndpointSlices belonging to a Service |
| `kubectl get pods -l app=nginx -o wide` | List Pods matching a label selector |

### Service connectivity and DNS

| Command | Purpose |
|---|---|
| `kubectl run network-test --image=busybox:1.36 --restart=Never --command -- sleep 3600` | Create a temporary Pod for network testing |
| `kubectl exec network-test -- nslookup <service-name>` | Resolve a Service using cluster DNS |
| `kubectl exec network-test -- nslookup <service-name>.<namespace>.svc.cluster.local` | Resolve a Service using its full DNS name |
| `kubectl exec network-test -- wget -qO- http://<service-name>` | Send an HTTP request to a Service |
| `kubectl exec network-test -- wget -qO- http://<service-ip>` | Send an HTTP request directly to a ClusterIP |
| `kubectl exec network-test -- wget -qO- http://<node-ip>:<node-port>` | Test NodePort connectivity from inside the cluster |
| `kubectl delete pod network-test` | Remove the network-testing Pod |

### Service types

| Type | Purpose |
|---|---|
| `ClusterIP` | Exposes a Service internally within the cluster |
| `NodePort` | Exposes a Service through a port on each node |
| `LoadBalancer` | Requests an external load balancer through an appropriate provider integration |

**Port terminology:**

- `port`: Port exposed by the Service.
- `targetPort`: Port where the application listens inside the Pod.
- `nodePort`: Port exposed on Kubernetes nodes.

## 6. kube-proxy and Networking Inspection

These commands were used with the local `kind` cluster.

### Inspect kube-system components

| Command | Purpose |
|---|---|
| `kubectl get pods -n kube-system` | Inspect Kubernetes system Pods |
| `kubectl get daemonsets -n kube-system` | Inspect DaemonSets such as kube-proxy and kindnet |
| `kubectl get configmap kube-proxy -n kube-system -o yaml` | Inspect kube-proxy configuration |

### Inspect iptables rules inside the kind node

| Command | Purpose |
|---|---|
| `docker exec learning-cluster-control-plane iptables --version` | Check iptables version and backend |
| `docker exec learning-cluster-control-plane iptables-save -t nat` | Display NAT table rules |
| `docker exec learning-cluster-control-plane iptables-save -t nat \| grep 'default/nginx-service'` | Inspect rules belonging to nginx-service |
| `docker exec learning-cluster-control-plane iptables-save -t nat \| grep -E '30080\|nginx-nodeport\|KUBE-NODEPORTS'` | Inspect NodePort-related rules |
| `docker exec learning-cluster-control-plane iptables -t nat -S <chain-name>` | Display rules belonging to a specific NAT chain |
| `docker exec learning-cluster-control-plane which conntrack` | Check whether the conntrack utility is installed |

**Important networking concepts:**

- `KUBE-SERVICES`: Matches Service traffic.
- `KUBE-NODEPORTS`: Matches NodePort traffic.
- `KUBE-SVC-*`: Selects a Service backend.
- `KUBE-SEP-*`: Handles an individual endpoint.
- `DNAT`: Rewrites the destination IP and/or port.
- `conntrack`: Tracks connections and their NAT state.

## 7. Cluster and Runtime Inspection

| Command | Purpose |
|---|---|
| `docker ps` | List running Docker containers |
| `docker exec -it <container-name> sh` | Open a shell inside a container |
| `crictl ps` | List containers managed through the CRI runtime |
| `crictl pods` | List runtime Pod sandboxes |

## 8. Configuration Management

### ConfigMap

#### Create and inspect

| Command | Purpose |
|---|---|
| `kubectl create configmap <configmap-name> --from-literal=KEY=value` | Create a ConfigMap using a literal key-value pair |
| `kubectl create configmap <configmap-name> --from-literal=KEY1=value1 --from-literal=KEY2=value2` | Create a ConfigMap with multiple key-value pairs |
| `kubectl get configmaps` | List ConfigMaps in the current namespace |
| `kubectl get configmap <configmap-name>` | Inspect ConfigMap metadata and key count |
| `kubectl describe configmap <configmap-name>` | Display ConfigMap keys and values |
| `kubectl get configmap <configmap-name> -o yaml` | Display the complete ConfigMap definition |
| `kubectl edit configmap <configmap-name>` | Edit an existing ConfigMap |

#### Consume ConfigMap values

| Manifest field | Purpose |
|---|---|
| `valueFrom.configMapKeyRef` | Inject one selected ConfigMap key as an environment variable |
| `envFrom.configMapRef` | Import all ConfigMap keys as environment variables |

Example using an individual key:

```yaml
env:
  - name: APP_NAME
    valueFrom:
      configMapKeyRef:
        name: app-config
        key: APP_NAME
```

Example importing all keys:

```yaml
envFrom:
  - configMapRef:
      name: app-config
```

### Secret

#### Create and inspect

| Command | Purpose |
|---|---|
| `kubectl create secret generic <secret-name> --from-literal=KEY=value` | Create a generic Secret using a literal key-value pair |
| `kubectl create secret generic <secret-name> --from-literal=KEY1=value1 --from-literal=KEY2=value2` | Create a Secret with multiple key-value pairs |
| `kubectl get secrets` | List Secrets in the current namespace |
| `kubectl get secret <secret-name>` | Inspect Secret metadata and type |
| `kubectl describe secret <secret-name>` | Inspect Secret metadata and key names without displaying values |
| `kubectl get secret <secret-name> -o yaml` | Display Secret data in Base64-encoded form |
| `kubectl edit secret <secret-name>` | Edit an existing Secret |

#### Consume Secret values

| Manifest field | Purpose |
|---|---|
| `valueFrom.secretKeyRef` | Inject one selected Secret key as an environment variable |
| `envFrom.secretRef` | Import all Secret keys as environment variables |

Example using an individual key:

```yaml
env:
  - name: GEMINI_API_KEY
    valueFrom:
      secretKeyRef:
        name: app-secrets
        key: GEMINI_API_KEY
```

Example importing all keys:

```yaml
envFrom:
  - secretRef:
      name: app-secrets
```

#### Update and decode

| Command | Purpose |
|---|---|
| `kubectl create secret generic <secret-name> --from-literal=KEY=value --dry-run=client -o yaml \| kubectl apply -f -` | Generate and apply an updated Secret |
| `kubectl get secret <secret-name> -o jsonpath='{.data.KEY}' \| base64 --decode` | Decode one Base64-encoded Secret value |

**Important:** The decoding command prints the sensitive value to your terminal. Use it only with test credentials or in a secure environment.

### Configuration changes and Pod restarts

| Command | Purpose |
|---|---|
| `kubectl delete pod <pod-name>` | Delete a Pod so it can be recreated from its manifest |
| `kubectl rollout restart deployment/<deployment-name>` | Restart a Deployment's Pods |
| `kubectl rollout status deployment/<deployment-name>` | Monitor Deployment rollout progress |
| `kubectl delete configmap <configmap-name>` | Delete a ConfigMap |
| `kubectl delete secret <secret-name>` | Delete a Secret |

**Important configuration concepts:**

- ConfigMaps store non-sensitive application configuration.
- Secrets store sensitive configuration such as API keys and database credentials.
- `configMapKeyRef` and `secretKeyRef` select individual keys.
- `envFrom` imports all keys from the referenced resource.
- Environment variables are populated when a container starts. Updating a ConfigMap or Secret does not update existing environment variables.
- Updating a Secret or ConfigMap alone does not automatically trigger a Deployment rollout.
- ConfigMap and Secret values injected through environment variables require replacement containers to receive updated values.
- Mounted ConfigMap and Secret files can update eventually, but applications must reload those files. A volume mount using `subPath` does not receive automatic updates.
- Base64 is encoding, not encryption. Secure Secrets using appropriate encryption-at-rest configuration and RBAC permissions.

## 9. Resource Management

### Node resource inspection

| Command | Purpose |
|---|---|
| `kubectl describe node <node-name>` | Inspect Node capacity, allocatable resources and allocated requests/limits |
| `kubectl get nodes -o wide` | Inspect Node information |
| `kubectl describe node <node-name> \| grep -A 8 'Allocated resources'` | Quickly inspect allocated resource requests and limits (Linux shell) |

### Pod resource inspection

| Command | Purpose |
|---|---|
| `kubectl describe pod <pod-name>` | Inspect a Pod's resource requests, limits, status and events |
| `kubectl get pod <pod-name> -o yaml` | Inspect the Pod's complete resource specification |
| `kubectl get pod <pod-name> -o jsonpath='{.status.qosClass}{"\n"}'` | Display the Pod's QoS class |
| `kubectl get pods -o custom-columns=NAME:.metadata.name,QOS:.status.qosClass,STATUS:.status.phase` | Display Pod names, QoS classes and phases |
| `kubectl get events --sort-by='.lastTimestamp'` | Inspect recent cluster events, including scheduling failures |
| `kubectl top pod <pod-name>` | Display Pod CPU and memory usage when Metrics Server is available |
| `kubectl top pods` | Display CPU and memory usage for Pods when Metrics Server is available |
| `kubectl top node` | Display Node CPU and memory usage when Metrics Server is available |

### Resource requests and limits

Example manifest configuration:

```yaml
resources:
  requests:
    cpu: "250m"
    memory: "128Mi"
  limits:
    cpu: "500m"
    memory: "512Mi"
```

| Resource | Request | Limit |
|---|---|---|
| CPU | Used by scheduler for placement and influences relative CPU weight | Caps CPU time; excess demand results in throttling |
| Memory | Used by scheduler for placement and contributes to eviction decisions | Enforced memory ceiling; exceeding it can result in OOM kill |

**Resource units:**

- `1000m` CPU = 1 CPU.
- `500m` CPU = 0.5 CPU.
- `250m` CPU = 0.25 CPU.
- `Mi` = mebibytes (1024 KiB).
- `Gi` = gibibytes (1024 MiB).

### QoS inspection

| QoS class | Configuration |
|---|---|
| `Guaranteed` | Every container has CPU and memory requests and limits, with request equal to limit for each resource |
| `Burstable` | At least one container has a CPU or memory request/limit, but the Pod does not qualify as Guaranteed |
| `BestEffort` | No container specifies CPU or memory requests or limits |

Inspect all Pod QoS classes:

```bash
kubectl get pods -o custom-columns=NAME:.metadata.name,QOS:.status.qosClass,STATUS:.status.phase
```

Inspect one Pod:

```bash
kubectl get pod <pod-name> -o jsonpath='{.status.qosClass}{"\n"}'
```

### Resource-related troubleshooting

| Command | Purpose |
|---|---|
| `kubectl describe pod <pod-name>` | Inspect resource-related scheduling and container events |
| `kubectl get pod <pod-name> -o wide` | Check whether a Pod has been assigned to a Node |
| `kubectl get events --sort-by='.lastTimestamp'` | Find `FailedScheduling`, `Insufficient memory`, `Insufficient cpu` and other events |
| `kubectl logs <pod-name> --previous` | Inspect logs from a previous container instance |
| `kubectl get pod <pod-name> -o yaml` | Inspect container termination state and exit information |

**Common resource-related states and reasons:**

- `Pending`: Pod has not completed scheduling or startup.
- `FailedScheduling`: Scheduler could not find a suitable Node.
- `Insufficient memory`: Node cannot satisfy the Pod's memory request.
- `Insufficient cpu`: Node cannot satisfy the Pod's CPU request.
- `OOMKilled`: Container was terminated because of memory exhaustion.
- `CrashLoopBackOff`: Container repeatedly fails and Kubernetes is delaying restart attempts.

### Linux cgroup inspection (kind-specific)

These commands inspect CPU controls inside the kind Node container. They assume the container name is `learning-cluster-control-plane`.

| Command | Purpose |
|---|---|
| `docker exec learning-cluster-control-plane cat /sys/fs/cgroup/cpu.max` | Inspect the Node-level CPU quota configuration |
| `docker exec learning-cluster-control-plane cat /sys/fs/cgroup/cpu.weight` | Inspect the Node-level CPU weight |
| `kubectl exec <pod-name> -- cat /sys/fs/cgroup/cpu.max` | Inspect a container's CPU quota |
| `kubectl exec <pod-name> -- cat /sys/fs/cgroup/cpu.weight` | Inspect a container's CPU weight |

**cgroup v2 concepts:**

- `cpu.max`: CPU quota and scheduling period.
- `cpu.weight`: Relative CPU allocation weight during contention.
- `cpu.max` format: `QUOTA PERIOD`.
- Example: `50000 100000` means 50,000 microseconds of CPU time per 100,000-microsecond period, equivalent to 0.5 CPU.

**Important resource concepts:**

- Requests are used by the scheduler to evaluate whether a Node can accommodate a Pod.
- Requests do not mean that CPU or memory is continuously consumed or exclusively reserved.
- A container can use more than its request if resources are available, subject to its limit.
- CPU limit enforcement results in throttling, not normally container termination.
- Memory limit enforcement can result in an OOM kill.
- A Pod can remain Pending when no Node can satisfy its resource requests.
- QoS class is based on resource requests and limits, not actual resource consumption.
- During Node memory pressure, Kubernetes considers Pod Priority, whether usage exceeds requests and other factors when deciding which Pods to evict.
- QoS class influences eviction behavior but does not alone determine eviction order.
- `kubectl top` requires a working Metrics Server. An unavailable Metrics API does not mean the Pod is unhealthy.

## 10. Useful Flags

| Flag | Purpose |
|---|---|
| `-n <namespace>` | Select a namespace |
| `-A` | Select all namespaces |
| `-o wide` | Display additional columns |
| `-o yaml` | Output resource in YAML |
| `-o jsonpath='<expression>'` | Extract specific fields from resource output |
| `-f <file>` | Specify a manifest file |
| `-w` | Watch for resource changes |
| `--all-namespaces` | Alternative to `-A` |
| `-l <selector>` | Filter resources using labels |

---

## Notes and Cautions

1. Replace placeholders such as `<pod-name>`, `<service-name>` and `<file.yaml>` with actual values. Do not include the angle brackets.
2. `kubectl get endpoints` is deprecated in newer Kubernetes versions. Prefer EndpointSlices.
3. A `LoadBalancer` Service can remain in `EXTERNAL-IP: <pending>` in a local kind cluster without a load-balancer implementation.
4. A kind NodePort is not automatically accessible through Windows `localhost:<nodePort>`. The kind node runs inside a Docker container, and host port mappings must be configured for host access.
5. A temporary `network-test` Pod created with `sleep 3600` exits after one hour. Recreate it if it has completed.
6. `iptables-save` and `conntrack` commands inspect Linux networking inside the kind node container, not directly on the Windows host.
7. ConfigMaps are intended for non-sensitive data. Do not store API keys, passwords or database credentials in them.
8. Base64-encoded Secret values are easily reversible. Do not treat Base64 as encryption.
9. Avoid committing real Secret values or credentials to Git. Restrict Secret access using RBAC and configure encryption at rest.
10. Updating a ConfigMap or Secret does not automatically update environment variables in already-running containers.
11. `kubectl top` requires Metrics Server to be installed and working in the cluster.
12. cgroup paths and CPU controls depend on the container runtime and cgroup version. The cgroup commands in Section 9 were verified against the local kind environment.

**Command reference principle:** Keep reusable commands here. Keep explanations, architecture diagrams, experiments and troubleshooting findings in their respective learning notes.