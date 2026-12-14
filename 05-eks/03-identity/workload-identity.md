
# EKS Workload Identity: Pod Identity and IRSA

## 1. The Problem: How Does a Pod Access AWS?

Imagine a backend application running inside an EKS Pod needs to upload files to S3.

The application needs AWS credentials to call the S3 API.

A dangerous approach would be storing credentials directly in the application:

```js
const credentials = {
  accessKeyId: "ACCESS_KEY",
  secretAccessKey: "SECRET_KEY"
};
```

Problems:
- Credentials can leak through source code.
- Rotation becomes difficult.
- Multiple workloads may share credentials.
- A compromised Pod may expose long-lived credentials.

A production application should use temporary credentials associated with its workload identity.

EKS supports two important approaches:

1. EKS Pod Identity.
2. IAM Roles for Service Accounts (IRSA).

## 2. Kubernetes ServiceAccount

Every Pod runs with a Kubernetes ServiceAccount.

If we don't specify one, Kubernetes normally assigns the namespace's `default` ServiceAccount.

We can create a dedicated ServiceAccount:

```yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: backend-service-account
  namespace: default
```

Use it in a Deployment:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: backend
spec:
  replicas: 2
  selector:
    matchLabels:
      app: backend
  template:
    metadata:
      labels:
        app: backend
    spec:
      serviceAccountName: backend-service-account
      containers:
        - name: backend
          image: backend:v1
```

The Pod now runs with `backend-service-account`.

A ServiceAccount provides a Kubernetes workload identity. EKS can connect that identity to an AWS IAM role.

## 3. EKS Pod Identity

EKS Pod Identity allows a Kubernetes ServiceAccount to be associated with an IAM role.

The application receives temporary AWS credentials without storing permanent access keys.

### Architecture

```mermaid
flowchart TB
    Pod[Backend Pod]
    SA[Kubernetes ServiceAccount]
    Agent[EKS Pod Identity Agent]
    Auth[EKS Auth API]
    IAM[IAM Role]
    STS[Temporary AWS Credentials]
    S3[S3 Bucket]

    Pod --> SA
    Pod --> Agent
    Agent --> Auth
    Auth --> IAM
    IAM --> STS
    STS --> Pod
    Pod --> S3
```

### How it works

1. Create a Kubernetes ServiceAccount.
2. Create an IAM role with the required permissions.
3. Create an EKS Pod Identity association between the ServiceAccount and IAM role.
4. The Pod Identity Agent runs on eligible worker Nodes as a DaemonSet (or is integrated in EKS Auto Mode).
5. The agent obtains temporary credentials through the EKS Auth API.
6. The AWS SDK inside the application discovers and uses those credentials.
7. Credentials are refreshed as needed.

Important:

The association is configured in EKS. It is not created by adding an IAM role annotation to the ServiceAccount YAML.

Pod Identity does not require an IAM OIDC provider for the cluster.

## 4. IRSA: IAM Roles for Service Accounts

IRSA is another way to connect Kubernetes ServiceAccounts to IAM roles.

It uses:
- An EKS OIDC identity provider.
- A projected ServiceAccount token.
- An IAM role trust policy.
- AWS Security Token Service (STS).

### Architecture

```mermaid
flowchart TB
    Pod[Backend Pod]
    SA[Kubernetes ServiceAccount]
    Token[Projected OIDC Token]
    STS[AWS STS]
    IAM[IAM Role]
    Creds[Temporary Credentials]
    S3[S3 Bucket]

    Pod --> SA
    SA --> Token
    Token --> STS
    STS --> IAM
    IAM --> Creds
    Creds --> Pod
    Pod --> S3
```

### How it works

1. Configure an IAM OIDC provider for the EKS cluster.
2. Create an IAM role with a trust policy for the cluster's OIDC identity.
3. Restrict the trust policy to the intended namespace and ServiceAccount.
4. Annotate the ServiceAccount with the IAM role ARN.
5. EKS provides a projected ServiceAccount token to the Pod.
6. The AWS SDK uses the token to request temporary credentials through STS.
7. The application uses those credentials to access AWS services.

Example ServiceAccount annotation:

```yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: backend-service-account
  namespace: default
  annotations:
    eks.amazonaws.com/role-arn: arn:aws:iam::123456789012:role/backend-s3-role
```

The account ID and role name are illustrative placeholders.

## 5. Pod Identity vs IRSA

| Feature | EKS Pod Identity | IRSA |
|---|---|---|
| Identity mapping | EKS association | ServiceAccount annotation and IAM trust |
| Credential service | EKS Auth API | AWS STS |
| OIDC provider | Not required | Required |
| Node agent | Pod Identity Agent | Not required |
| Temporary credentials | Yes | Yes |
| Scope | EKS | OIDC-based federation, including EKS |

Both approaches provide workload-specific temporary credentials.

For new EKS workloads, Pod Identity is a good starting point when supported by your environment and SDK requirements.

IRSA remains supported and is useful for existing deployments or compatibility requirements.

## 6. Using AWS SDK in a Node.js Backend

The application should not manually store or pass access keys.

Install the SDK:

```bash
pnpm add @aws-sdk/client-s3
```

Example:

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
    Key: "uploads/report.txt",
    Body: "Hello from EKS"
  })
);
```

Notice that we don't pass access keys.

The AWS SDK default credential provider chain discovers the credentials made available through the configured workload identity mechanism.

The SDK uses temporary credentials to sign AWS requests.

## 7. Important Security Consideration: Node IAM Role Leakage

A common mistake is giving worker Nodes broad IAM permissions and assuming Pods cannot use them.

If a Pod can access the EC2 Instance Metadata Service (IMDS), it may obtain credentials associated with the Node IAM role.

This can undermine workload-level permission isolation.

Production considerations:
- Give Node roles only the permissions Nodes actually need.
- Use Pod Identity or IRSA for application permissions.
- Restrict unnecessary access to IMDS.
- Apply least-privilege IAM policies.
- Avoid sharing powerful roles between unrelated workloads.

## 8. Production Example: OneClick Backend

Imagine OneClick has two workloads:

### Email Analysis Worker

Needs to:
- Read an email-processing object from S3.
- Write analysis output to S3.

### API Backend

Needs to:
- Generate pre-signed upload URLs.
- Read selected user files.

These workloads should have separate ServiceAccounts and IAM roles.

That way, compromising the API does not automatically grant the email worker's permissions.

## 9. Troubleshooting

When an application receives `AccessDenied`:

1. Check which ServiceAccount the Pod uses.
2. Verify the Pod Identity association or IRSA annotation.
3. Check IAM role trust configuration.
4. Verify the IAM policy allows the requested action.
5. Check bucket policies and KMS permissions.
6. Check whether the AWS SDK is using the expected credentials.

Useful command:

```bash
kubectl get pod <pod-name> -o yaml
```

Inspect the ServiceAccount:

```bash
kubectl get serviceaccount backend-service-account -o yaml
```

From an authorized workload environment, verify the AWS identity:

```bash
aws sts get-caller-identity
```

The returned identity should correspond to the expected workload role.

## 10. Key Takeaways

- Kubernetes ServiceAccounts identify workloads inside Kubernetes.
- EKS Pod Identity and IRSA connect ServiceAccounts to IAM roles.
- Both provide temporary AWS credentials.
- Pod Identity uses the EKS Auth API and an agent.
- IRSA uses OIDC federation and AWS STS.
- AWS SDKs can discover credentials automatically.
- Never hardcode long-lived AWS credentials in application code.
- Use separate workload identities and least-privilege permissions.

## 11. References

- [EKS Pod Identity](https://docs.aws.amazon.com/eks/latest/userguide/pod-identities.html)
- [How EKS Pod Identity Works](https://docs.aws.amazon.com/eks/latest/userguide/pod-id-how-it-works.html)
- [IAM Roles for Service Accounts](https://docs.aws.amazon.com/eks/latest/userguide/iam-roles-for-service-accounts.html)
- [AWS SDK for JavaScript](https://docs.aws.amazon.com/sdk-for-javascript/v3/developer-guide/welcome.html)
