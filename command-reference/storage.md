# Kubernetes Storage Command Reference

## 1. StorageClass Commands

| Command | Purpose |
|---|---|
| `kubectl get storageclass` | List available StorageClasses |
| `kubectl get sc` | Short form to list StorageClasses |
| `kubectl describe storageclass <name>` | Inspect provisioner, reclaim policy and binding mode |
| `kubectl get storageclass -o yaml` | Display complete StorageClass configuration |

## 2. PersistentVolume (PV) Commands

| Command | Purpose |
|---|---|
| `kubectl get pv` | List all PersistentVolumes |
| `kubectl get pv -o wide` | Display additional PV information |
| `kubectl describe pv <pv-name>` | Inspect a PersistentVolume |
| `kubectl get pv <pv-name> -o yaml` | Display complete PV configuration |
| `kubectl delete pv <pv-name>` | Delete a PersistentVolume |

## 3. PersistentVolumeClaim (PVC) Commands

| Command | Purpose |
|---|---|
| `kubectl get pvc` | List PVCs in the current namespace |
| `kubectl get pvc -A` | List PVCs across all namespaces |
| `kubectl get pvc -o wide` | Display additional PVC information |
| `kubectl describe pvc <pvc-name>` | Inspect claim status, binding and events |
| `kubectl get pvc <pvc-name> -o yaml` | Display complete PVC configuration |
| `kubectl delete pvc <pvc-name>` | Delete a PersistentVolumeClaim |

## 4. StatefulSet Commands

| Command | Purpose |
|---|---|
| `kubectl get statefulsets` | List StatefulSets |
| `kubectl get sts` | Short form to list StatefulSets |
| `kubectl describe statefulset <name>` | Inspect StatefulSet configuration and status |
| `kubectl get statefulset <name> -o yaml` | Display complete StatefulSet configuration |
| `kubectl scale statefulset <name> --replicas=<count>` | Change StatefulSet replica count |
| `kubectl delete statefulset <name>` | Delete a StatefulSet |

## 5. Storage Troubleshooting

| Command | Purpose |
|---|---|
| `kubectl get pvc` | Check whether a claim is Pending or Bound |
| `kubectl describe pvc <pvc-name>` | Inspect provisioning and binding events |
| `kubectl get pv` | Check PV status and reclaim policy |
| `kubectl get storageclass` | Inspect available storage provisioners |
| `kubectl get pods -o wide` | Identify which Node runs a Pod |
| `kubectl get events --sort-by=.metadata.creationTimestamp` | Inspect recent cluster events |

## 6. Volume Inspection

| Command | Purpose |
|---|---|
| `kubectl describe pod <pod-name>` | Inspect Pod volumes and mounts |
| `kubectl get pod <pod-name> -o yaml` | Inspect volume and volumeMount configuration |
| `kubectl exec <pod-name> -- ls -lah <mount-path>` | Inspect files inside a mounted volume |
| `kubectl exec <pod-name> -- df -h <mount-path>` | Inspect mounted filesystem capacity |

## Important Notes

- Deleting a Pod does not normally delete its PVC.
- Deleting a StatefulSet does not automatically delete PVCs created by `volumeClaimTemplates`.
- Deleting a PVC can trigger PV reclaim behavior.
- With `Delete` reclaim policy, underlying storage is deleted when supported by the provisioner.
- Always verify storage requirements and reclaim policy before deleting PVCs or PVs.
- `ReadWriteOnce` means read-write mounting by one Node at a time, not necessarily one Pod.
- StatefulSet replicas receive separate PVCs through `volumeClaimTemplates`.