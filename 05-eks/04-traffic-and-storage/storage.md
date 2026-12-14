
# Storage in Amazon EKS

## 1. Why Does Storage Matter?

Containers are designed to be replaceable.

If a Pod is deleted and recreated, its container filesystem does not provide reliable persistent storage.

Imagine a backend application that stores uploaded files inside its container:

```text
Backend Pod
    |
    v
/uploads/profile.png
```

If the Pod is deleted, that file may be lost.

Production applications should store persistent data outside the replaceable container filesystem.

Amazon EKS supports several storage options, including:

- Amazon EBS
- Amazon EFS
- Amazon S3

They have different purposes.

## 2. Amazon EBS — Block Storage

Amazon Elastic Block Store provides persistent block storage volumes.

Think of EBS as a virtual disk that can be attached to an EC2 instance.

Typical use cases:
- Database storage.
- Stateful applications.
- Applications requiring block-level storage.

### Architecture

```text
EKS Pod
   |
   v
PersistentVolumeClaim
   |
   v
PersistentVolume
   |
   v
EBS CSI Driver
   |
   v
EBS Volume
```

### Important characteristics

- Provides block storage.
- Commonly used with Kubernetes PersistentVolumes.
- Supports persistence beyond Pod replacement.
- EBS volumes are Availability Zone scoped.
- A volume generally cannot be attached to multiple Nodes simultaneously in the usual ReadWriteOnce configuration.

Important:

ReadWriteOnce means a volume can be mounted read-write by one Node at a time. It does not necessarily mean only one Pod can use it.

If a Pod moves to another Node, Kubernetes and the CSI driver must coordinate detaching and attaching the volume. The destination Node must be in a compatible Availability Zone.

## 3. Amazon EFS — Shared File Storage

Amazon Elastic File System provides managed network file storage.

Multiple Pods across different Nodes can access the same filesystem.

Typical use cases:
- Shared application files.
- Shared content directories.
- Workloads requiring concurrent filesystem access.

### Architecture

```text
             EFS Filesystem
                    |
          ---------------------
          |         |         |
          v         v         v
       Pod A      Pod B     Pod C
       Node 1     Node 2    Node 3
```

### Important characteristics

- Network file storage.
- Supports shared access across Nodes.
- Commonly used with ReadWriteMany (RWX).
- Can be mounted by multiple Pods when configured correctly.
- Requires EFS networking and access configuration.

EFS is useful when multiple application replicas need access to the same filesystem.

## 4. Amazon S3 — Object Storage

Amazon Simple Storage Service is object storage.

It stores objects inside buckets rather than providing a normal shared filesystem.

Typical use cases:
- User uploads.
- Images and videos.
- Documents.
- Backups.
- Generated reports.
- Data exports.

### Architecture

```text
Node.js Backend Pods
       |
       v
AWS SDK
       |
       v
Amazon S3 Bucket
       |
       v
Stored Objects
```

A backend application can upload an object using the AWS SDK.

```js
import {
  S3Client,
  PutObjectCommand
} from "@aws-sdk/client-s3";

const s3 = new S3Client({
  region: process.env.AWS_REGION
});

await s3.send(
  new PutObjectCommand({
    Bucket: "my-app-bucket",
    Key: "uploads/profile.png",
    Body: fileBuffer,
    ContentType: "image/png"
  })
);
```

The application stores the object key or relevant metadata in PostgreSQL.

S3 is not a traditional POSIX filesystem.

Applications should normally use the S3 API rather than assuming files can be read and written like local disk files.

## 5. EBS vs EFS vs S3

| Feature | EBS | EFS | S3 |
|---|---|---|---|
| Storage type | Block | File | Object |
| Typical access | Attached volume | Network filesystem | HTTP/API |
| Shared across Nodes | Generally no | Yes | Yes, through API |
| Kubernetes integration | EBS CSI | EFS CSI | AWS SDK or optional CSI |
| Common use | Database disk | Shared files | Uploads and backups |
| Availability model | AZ scoped | Regional service | Regional service |

Choose storage based on the application's access pattern, not simply because it runs inside Kubernetes.

## 6. What Is CSI?

CSI stands for Container Storage Interface.

It is a standard interface that allows Kubernetes to integrate with external storage systems.

A CSI driver connects Kubernetes storage resources to the storage provider.

For AWS EKS:

- EBS CSI Driver manages EBS volumes.
- EFS CSI Driver manages EFS filesystem access.

### Simplified architecture

```mermaid
flowchart TB
    Pod[Application Pod]
    PVC[PersistentVolumeClaim]
    PV[PersistentVolume]
    CSI[CSI Driver]
    AWS[AWS Storage Service]

    Pod --> PVC
    PVC --> PV
    PV --> CSI
    CSI --> AWS
```

The CSI driver handles provider-specific provisioning and volume operations.

It removes the need for Kubernetes itself to implement every storage provider's internal API.

## 7. Kubernetes Storage Resources

### PersistentVolume (PV)

Represents storage available to the cluster.

### PersistentVolumeClaim (PVC)

Represents an application's request for storage.

### StorageClass

Defines how storage should be provisioned.

For dynamically provisioned EBS storage, a StorageClass can reference the EBS CSI provisioner.

Example:

```yaml
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: ebs-gp3
provisioner: ebs.csi.aws.com
volumeBindingMode: WaitForFirstConsumer
parameters:
  type: gp3
  encrypted: "true"
reclaimPolicy: Delete
```

PVC example:

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: database-storage
spec:
  accessModes:
    - ReadWriteOnce
  storageClassName: ebs-gp3
  resources:
    requests:
      storage: 20Gi
```

The EBS CSI driver must be installed and configured with the required IAM permissions.

`WaitForFirstConsumer` delays volume provisioning until a Pod uses the PVC. This helps Kubernetes choose a compatible Availability Zone.

Important:

`reclaimPolicy: Delete` can delete the underlying dynamically provisioned volume when the PVC is released. Choose the policy deliberately and protect important data with backups.

## 8. Production Example: OneClick

Imagine OneClick runs on EKS.

It needs to store:

| Data | Recommended Storage |
|---|---|
| PostgreSQL database files | EBS, when self-hosted |
| User-uploaded email attachments | S3 |
| Generated reports | S3 |
| Shared files required by multiple Pods | EFS, if filesystem semantics are needed |
| Temporary request files | Container temporary storage |

For a managed database such as Amazon RDS, database storage is managed outside the Kubernetes cluster.

For user uploads, S3 is generally a better fit than mounting a shared filesystem into every backend Pod.

The database can store:

```text
file_id
user_id
s3_object_key
content_type
created_at
```

The actual file remains in S3.

## 9. Common Production Mistakes

- Storing persistent user data only inside a container.
- Assuming EBS can be mounted read-write by multiple Nodes.
- Ignoring Availability Zone constraints.
- Using EFS when object storage is a better fit.
- Treating S3 as a normal POSIX filesystem.
- Deleting PVCs without understanding the reclaim policy.
- Forgetting CSI driver IAM permissions.
- Assuming a StatefulSet automatically provides database replication or high availability.

## 10. Troubleshooting

Inspect PVCs:

```bash
kubectl get pvc
```

Inspect PVs:

```bash
kubectl get pv
```

Inspect StorageClasses:

```bash
kubectl get storageclass
```

Describe a PVC:

```bash
kubectl describe pvc <pvc-name>
```

Inspect CSI driver Pods:

```bash
kubectl get pods -n kube-system
```

When a PVC remains Pending, investigate:

1. StorageClass configuration.
2. CSI driver availability.
3. IAM permissions.
4. Availability Zone compatibility.
5. Volume provisioning events.
6. Available storage quotas and capacity.

## 11. Key Takeaways

- EBS provides block storage.
- EFS provides shared network file storage.
- S3 provides object storage.
- CSI integrates external storage with Kubernetes.
- PV and PVC represent storage and storage requests.
- Storage design must consider availability, access patterns, and failure recovery.
- Stateless backend Pods should not depend on their local container filesystem for persistent user data.

## 12. References

- [EKS Storage](https://docs.aws.amazon.com/eks/latest/userguide/storage.html)
- [Amazon EBS CSI Driver](https://docs.aws.amazon.com/eks/latest/userguide/ebs-csi.html)
- [Amazon EFS CSI Driver](https://docs.aws.amazon.com/eks/latest/userguide/efs-csi.html)
- [Kubernetes Persistent Volumes](https://kubernetes.io/docs/concepts/storage/persistent-volumes/)
- [Amazon S3](https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html)
