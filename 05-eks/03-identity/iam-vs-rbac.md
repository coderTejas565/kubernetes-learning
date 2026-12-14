
# IAM vs Kubernetes RBAC in EKS

## 1. Why Do We Need Two Permission Systems?

In EKS, we work with two different security boundaries:

1. AWS resources and services.
2. Kubernetes cluster resources.

AWS IAM controls access to AWS services.

Kubernetes RBAC controls access to Kubernetes API resources.

They solve different problems and should not be confused.

## 2. AWS IAM

IAM stands for Identity and Access Management.

It controls who or what can access AWS resources.

Examples:
- Read objects from S3.
- Access an RDS-related AWS API.
- Describe EC2 instances.
- Create or manage AWS resources.

IAM building blocks:

- IAM User: Identity for a person or application (long-lived user credentials should generally be avoided for workloads).
- IAM Role: Identity with permissions that can be assumed.
- IAM Policy: Defines allowed or denied AWS actions.
- IAM Group: Groups IAM users for permission management.

Example IAM policy:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:GetObject"
      ],
      "Resource": "arn:aws:s3:::my-app-bucket/*"
    }
  ]
}
```

This policy allows reading objects from the specified S3 bucket.

It does not grant permission to list Kubernetes Pods or modify Deployments.

## 3. Kubernetes RBAC

RBAC stands for Role-Based Access Control.

It controls what authenticated identities can do through the Kubernetes API.

Examples:
- View Pods.
- Read Deployments.
- Create ConfigMaps.
- Update Services.
- Delete resources in a namespace.

Important RBAC resources:

### Role

Defines permissions inside a specific namespace.

### ClusterRole

Defines permissions that can apply across the cluster or to cluster-scoped resources.

### RoleBinding

Grants a Role or ClusterRole to a subject within a namespace.

### ClusterRoleBinding

Grants a ClusterRole across the cluster.

Example:

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: pod-reader
  namespace: default
rules:
  - apiGroups: [""]
    resources: ["pods"]
    verbs: ["get", "list", "watch"]
```

This Role allows reading Pods in the `default` namespace.

To grant it to a user:

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: pod-reader-binding
  namespace: default
subjects:
  - kind: User
    name: developer@example.com
    apiGroup: rbac.authorization.k8s.io
roleRef:
  kind: Role
  name: pod-reader
  apiGroup: rbac.authorization.k8s.io
```

## 4. How IAM and RBAC Work Together in EKS

When a developer runs:

```bash
kubectl get pods
```

The request goes through the Kubernetes API server.

Conceptually:

1. The developer authenticates using an AWS identity.
2. EKS recognizes the identity.
3. EKS maps the identity to Kubernetes authorization through an access policy or Kubernetes groups.
4. Kubernetes authorization determines whether the operation is allowed.
5. The API server returns the result.

Authentication answers:

"Who are you?"

Authorization answers:

"What are you allowed to do?"

## 5. EKS Access Entries

EKS Access Entries connect AWS IAM identities to Kubernetes cluster access.

They are the recommended modern approach for granting IAM identities access to an EKS cluster.

An Access Entry can associate an IAM identity with:
- Kubernetes groups.
- EKS access policies.

For example:

```text
IAM Role: DeveloperRole
        |
        v
EKS Access Entry
        |
        v
Kubernetes Group: developers
        |
        v
RoleBinding
        |
        v
Read Pods and Deployments
```

An EKS access policy is different from an IAM policy.

- IAM policy controls AWS API permissions.
- EKS access policy grants Kubernetes cluster access through EKS.
- Kubernetes RBAC grants permissions through Kubernetes Roles and Bindings.

EKS access policies and Kubernetes RBAC are alternative authorization mechanisms that can both be enabled in a cluster.

## 6. Legacy aws-auth ConfigMap

Historically, EKS used the `aws-auth` ConfigMap in the `kube-system` namespace to map IAM identities to Kubernetes users and groups.

Access Entries provide a newer, managed alternative.

For new clusters, prefer Access Entries when supported by the cluster configuration.

## 7. Real-World Example

Imagine a backend team with two requirements.

### Developer

Needs to:
- View Pods.
- Inspect Deployments.
- Read application logs.

They need:
- AWS identity for cluster authentication.
- EKS access configuration.
- Appropriate Kubernetes authorization.

### Backend Application

Needs to:
- Read files from S3.
- Upload generated reports to S3.

It needs:
- A Kubernetes ServiceAccount.
- A workload IAM identity.
- An IAM policy allowing only the required S3 operations.

The developer's permissions and the application's permissions should remain separate.

## 8. Common Security Mistakes

- Giving developers cluster-admin access unnecessarily.
- Giving workloads broad AWS permissions.
- Confusing IAM policies with Kubernetes RBAC.
- Sharing IAM user access keys with application Pods.
- Granting permissions at cluster scope when namespace scope is sufficient.
- Reusing one powerful IAM role across unrelated workloads.

Follow the principle of least privilege: grant only the permissions required for a specific task.

## 9. Key Takeaways

- IAM controls access to AWS services and APIs.
- Kubernetes RBAC controls access to Kubernetes API resources.
- EKS Access Entries connect IAM identities to cluster authorization.
- EKS access policies are not IAM policies.
- Developers and application workloads need different identities.
- Least privilege reduces the impact of compromised credentials.

## 10. References

- [EKS Access Entries](https://docs.aws.amazon.com/eks/latest/userguide/access-entries.html)
- [EKS Access Policies](https://docs.aws.amazon.com/eks/latest/userguide/access-policies.html)
- [Kubernetes RBAC](https://kubernetes.io/docs/reference/access-authn-authz/rbac/)
- [IAM Best Practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html)
