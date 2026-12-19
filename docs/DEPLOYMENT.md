# Deploying Secret Fredrick (AWS ap-south-1)

Everything is infrastructure as code: two CloudFormation stacks, plus an optional third for CI. Nothing is
set up by hand in the console.

| Stack | Template | What it holds |
|---|---|---|
| `secret-fredrick` | `infra/template.yaml` (SAM) | HTTP API + JWT authorizer, 3 Lambdas (Node 22, arm64), DynamoDB `SecretFredrick` (PITR on), Cognito `secret-fredrick-users` (email one-time codes via SES), alarms, 14-day logs |
| `secret-fredrick-web` | `infra/web.yaml` | CloudFront, EC2 t4g.micro + Nginx (AL2023 arm64), Elastic IP, security group, artifact bucket, SSM parameter with the site URL |
| `secret-fredrick-ci` (optional) | `infra/github-oidc.yaml` | GitHub OIDC provider, deploy role, CloudFormation execution role |

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    U[Phone / laptop]
  end
  U -- "HTTPS (HTTP/2, HTTP/3)" --> CF["CloudFront<br/>*.cloudfront.net or custom domain<br/>HSTS · CSP · nosniff"]
  CF -- "HTTP :80<br/>(origin-facing prefix list only)" --> EC2["EC2 t4g.micro · AL2023<br/>Nginx: /var/www/secret-fredrick/current<br/>(Elastic IP)"]
  U -- "HTTPS + Cognito ID token" --> APIGW["API Gateway HTTP API<br/>JWT authorizer · CORS = site only"]
  U -- "EMAIL_OTP sign-in" --> COG["Cognito user pool<br/>secret-fredrick-users"]
  COG -- codes --> SES[(SES)]
  APIGW --> L1[groups λ] & L2[draw λ] & L3[slips λ]
  L1 & L2 & L3 --> DDB[(DynamoDB<br/>SecretFredrick · PITR)]
  L1 & L2 & L3 -. errors .-> CW[CloudWatch alarms] --> SNS[SNS → email]
  APIGW -. 5xx .-> CW

  subgraph Deploy ["Deploy (no SSH)"]
    DEV[scripts/deploy-web.sh] -- "site.tgz" --> S3[(S3 artifact bucket<br/>private · versioned · 30-day expiry)]
    DEV -- "SSM Run Command" --> EC2
    S3 -- "instance role: s3:GetObject" --> EC2
    DEV -- invalidation --> CF
  end
```

- **CloudFront** terminates HTTPS. HTML uses a custom no-cache policy (TTL 0, so a new release is live as
  soon as the symlink switches). The managed `CachingDisabled` policy is not used because it also turns off
  CloudFront compression; HTML would then go out uncompressed (47 KB instead of about 12 KB). `/_astro/*`, `/fredrick/*` and `/vendor/*` use `CachingOptimized`. Compression is on,
  plain HTTP redirects to HTTPS, and the price class is `PriceClass_200`, which includes the Indian edge
  locations (`PriceClass_100` doesn't).
- **Response headers policy:** HSTS (2 years), `X-Content-Type-Options`, `Referrer-Policy`,
  `X-Frame-Options: DENY`, `Permissions-Policy`, and this CSP:
  - `script-src 'self'` plus the sha256 hashes of the build's few inline scripts.
    `scripts/csp-hashes.mjs` computes them and `deploy-web.sh` keeps them in step.
  - `connect-src` allows the API Gateway URL, `cognito-idp.ap-south-1.amazonaws.com` and `blob:`.
  - Google Fonts in `style-src` and `font-src`. The fonts are now self-hosted (see "Performance"), so this
    allowance is unused and can be dropped.
  - `blob:` in `img-src` and `worker-src` for three.js.
- **EC2:** there is no key pair and no port 22.
  - Inbound: only port 80, only from the `com.amazonaws.global.cloudfront.origin-facing` managed prefix list.
  - Outbound: only port 443 (dnf, SSM, S3).
  - IMDSv2 only (AL2023 default), standard CPU credits (no surprise bill), encrypted gp3 8 GB root volume.
- **Nginx** (`deploy/nginx.conf`):
  - Serves the static Astro build with gzip, including `model/gltf-binary`. `gzip_proxied any` is set,
    because CloudFront sends `Via`.
  - Sets the `.glb` MIME type.
  - Caching: one year, immutable, for `/_astro`, `/vendor` and the GLB; 5 minutes for `fred3d.js`;
    `no-cache` for HTML.
  - `/join/<code>` serves the `/join/_/` shell, and `/g/*` falls back to `/g/home/`.
  - `infra/web.yaml` writes this config on first boot, and every deploy re-installs it after `nginx -t`.
    `scripts/check-nginx-sync.mjs` keeps the two copies identical.
- **Releases** live in `/var/www/secret-fredrick/releases/<UTC timestamp>`. `current` is a symlink that is
  switched with an atomic `rename`. The last 3 releases are kept.

## One-time setup

Tools: AWS CLI v2, SAM CLI, Node 22, Git Bash on Windows (or any bash), and credentials for account
065948378116.

```bash
# 0. Backend already exists (stack secret-fredrick). The web stack needs its ApiUrl output.
# 1. Web hosting: EC2 + Nginx + Elastic IP + CloudFront + artifact bucket (about 5-8 min)
bash scripts/deploy-web-stack.sh
# 2. Backend update: CORS = SiteUrl, DemoMode, alarms, PITR, 14-day logs; then writes .env.production
bash scripts/deploy-api.sh            # shows the changeset; answer y
# 3. Confirm the SNS subscription: AWS emails oswaldshiloo@gmail.com "AWS Notification - Subscription Confirmation"
# 4. First release
bash scripts/deploy-web.sh
```

The backend reads `SiteUrl` from the SSM parameter `/secret-fredrick/web/site-url`, which the web stack
writes. That is why the web stack goes first and why the stacks don't import each other's outputs. The
web stack gets the API URL as a parameter, for its CSP.

### Custom domain (optional)

CloudFront only uses ACM certificates from **us-east-1**:

```bash
aws acm request-certificate --region us-east-1 --domain-name fredrick.example.com --validation-method DNS \
  --tags Key=project,Value=secret-fredrick
# add the CNAME it asks for at your DNS host, wait for ISSUED, then:
DOMAIN=fredrick.example.com CERT_ARN=arn:aws:acm:us-east-1:065948378116:certificate/... bash scripts/deploy-web-stack.sh
bash scripts/deploy-api.sh   # CORS follows the new SiteUrl
bash scripts/deploy-web.sh   # invite links / QR use the new URL
# finally point fredrick.example.com (CNAME or ALIAS) at the CloudFrontDomain output
```

## Everyday commands

| What | Command |
|---|---|
| Ship the frontend | `bash scripts/deploy-web.sh` |
| Ship the backend | `bash scripts/deploy-api.sh` |
| Roll back the frontend | `bash scripts/rollback-web.sh` (previous release) or `bash scripts/rollback-web.sh 20261219143000` |
| Regenerate `.env.production` | `bash scripts/env-from-stacks.sh` |
| Change hosting (web.yaml) | `bash scripts/deploy-web-stack.sh` |
| After editing `deploy/nginx.conf` | `node scripts/check-nginx-sync.mjs --write`, then `deploy-web.sh` installs it (`deploy-web-stack.sh` only matters for new instances) |

What `deploy-web.sh` does:

1. Writes `.env.production` from both stacks.
2. Runs `npm run build`, then writes `release.txt` with the release timestamp.
3. Fails if the build points at the local mock API.
4. Updates the CSP hashes in the web stack if the inline scripts changed.
5. Packs `web/dist` with tar and copies it with `aws s3 cp` to `s3://<bucket>/releases/<ts>/`.
6. Runs `deploy/remote/release.sh` on the instance with `ssm send-command` (AWS-RunShellScript). That script
   downloads and unpacks the release, installs `nginx.conf` if it changed (with a guard), switches the symlink
   atomically, runs `nginx -t` and reloads Nginx, then prunes old releases so 3 remain.
7. Creates a CloudFront invalidation for `/*`. A single wildcard path covers everything: `/*.html` is not a
   valid invalidation path, because a wildcard must be the last character.
8. Checks with curl that the site returns `200` and that `/release.txt` shows the new timestamp.

`.env.production` holds: `PUBLIC_SITE_URL`, `PUBLIC_API_URL`, `PUBLIC_USER_POOL_ID`,
`PUBLIC_USER_POOL_CLIENT_ID`, `PUBLIC_REGION=ap-south-1`, `PUBLIC_DEMO_MODE=false` and
`PUBLIC_LOCAL_AUTH=false`. It is gitignored and regenerated on every deploy.

### Local development against AWS

With `Stage=prod`, CORS only allows the CloudFront URL, so `npm run dev` on `127.0.0.1:4321` can no
longer call the real API. Use one of these:

- `npm run mock:api` plus `PUBLIC_LOCAL_AUTH=true`, which needs no AWS (see README), or
- deploy with `Stage=dev` in `infra/samconfig.toml`, which also allows `http://127.0.0.1:4321` and
  `http://localhost:4321`. Set it back to `prod` afterwards.

## SES and Cognito

SES stays in the sandbox, so only verified addresses receive sign-in codes. To add a tester, and for the
production-access request text, see [ses-production-access.md](ses-production-access.md).

## CI (optional): GitHub Actions with OIDC

`.github/workflows/deploy.yml` runs on every push to `main`: tests, then `deploy-api`, then `deploy-web`.
It uses a short-lived OIDC session and stores no AWS keys. To turn it on:

```bash
aws cloudformation deploy --region ap-south-1 --stack-name secret-fredrick-ci --template-file infra/github-oidc.yaml \
  --capabilities CAPABILITY_NAMED_IAM --tags project=secret-fredrick \
  --parameter-overrides GitHubRepo=<owner>/<repo>
# if the account already has the GitHub OIDC provider, add ExistingOidcProviderArn=arn:aws:iam::065948378116:oidc-provider/token.actions.githubusercontent.com
aws cloudformation describe-stacks --region ap-south-1 --stack-name secret-fredrick-ci --query 'Stacks[0].Outputs'
gh variable set AWS_DEPLOY_ROLE_ARN --body <DeployRoleArn>
gh variable set CFN_EXEC_ROLE_ARN   --body <CfnExecRoleArn>
```

- **Deploy role:** can only work on the two stacks' change sets, upload to the artifact and SAM buckets,
  send `AWS-RunShellScript` to instances tagged `project=secret-fredrick`, read command results, and
  invalidate distributions tagged `project=secret-fredrick`.
- **Execution role:** CloudFormation uses it to change the resources, so the workflow never holds
  Lambda, IAM or EC2 write access.
- Once a stack has been deployed with `--role-arn`, CloudFormation keeps using that role for later
  updates, including local ones.

## Costs (ap-south-1, on-demand; check the current pricing pages)

Account 065948378116 is on the **paid plan with no free credits left**, so the 12-month EC2 free tier does
not apply. These are monthly figures at the time of writing:

| Item | Monthly | Notes |
|---|---|---|
| EC2 t4g.micro, 24×7 | ≈ $6.10 | $0.0084/h. Standard CPU credits, so no burst surcharge |
| Public IPv4 (the Elastic IP) | ≈ $3.65 | $0.005/h while attached. Every public IPv4 costs this, Elastic or not |
| EBS gp3 8 GB | ≈ $0.70 | |
| CloudFront | $0 | Always free: 1 TB out + 10 M requests a month. EC2 → CloudFront transfer is free |
| S3 artifacts | < $0.01 | A few MB per release, expired after 30 days |
| DynamoDB PITR | ≈ $0 | $0.20 per GB-month of table size; the table is a few KB |
| CloudWatch: 4 alarms, logs | $0 | 10 alarms and 5 GB of logs are always free |
| SNS email, SSM Run Command, SSM parameter | $0 | |
| Lambda, HTTP API, DynamoDB requests, Cognito Essentials (≤ 10k MAU) | ≈ $0 | At demo traffic |
| **Total** | **≈ $10.50 / month** (≈ ₹900), ≈ $0.35 a day | Almost all of it is the instance and its IPv4 address |

To stop paying for hosting between demos, tear down the web stack (below) and redeploy it later. That
takes about 10 minutes, and you get a new CloudFront URL unless you use a custom domain.

## Performance (Lighthouse mobile, landing page)

| Change | Performance |
|---|---|
| First deploy | 63 (FCP 3.4 s, TBT 830 ms) |
| Self-hosted Fredoka and Inter (same variable fonts, same family names, preloaded) and inlined CSS: nothing render-blocking | |
| 3D Fredrick starts after `load` when the page is idle; shaders compile with `compileAsync`; render pixel ratio capped at 1.5 | 81–83 |
| HTML compressed at CloudFront (custom no-cache policy instead of `CachingDisabled`) | 83–87 |
| Start-up steps yield to the main thread between import, parse, create and compile | **83–87, median 85** over 5 runs |

Accessibility, Best Practices and SEO are all 100. The blocking time that remains is mostly the one-time
evaluation of `three.module.min.js` (about 300 ms at Lighthouse's 4× CPU throttle) and Lighthouse's own
injected scripts. Headless Chrome also renders WebGL in software (SwiftShader), so real phones do better.
Re-run it with:

```bash
npx lighthouse https://<SiteUrl>/ --form-factor=mobile --only-categories=performance --chrome-flags="--headless=new"
```

## Teardown

This deletes the hosting. The backend and its data stay untouched.

```bash
# 1. Empty the versioned artifact bucket: every object version and delete marker.
B=$(aws cloudformation describe-stacks --region ap-south-1 --stack-name secret-fredrick-web \
  --query "Stacks[0].Outputs[?OutputKey=='ArtifactBucket'].OutputValue" --output text)
aws s3api list-object-versions --bucket "$B" --output json \
  --query '{Objects: [Versions, DeleteMarkers][][].{Key: Key, VersionId: VersionId}}' > /tmp/del.json
aws s3api delete-objects --bucket "$B" --delete file:///tmp/del.json   # skip if the bucket is already empty
# 2. Delete the web stack: CloudFront is disabled then deleted (~5-15 min); EC2, Elastic IP and SG go too.
aws cloudformation delete-stack --region ap-south-1 --stack-name secret-fredrick-web
aws cloudformation wait stack-delete-complete --region ap-south-1 --stack-name secret-fredrick-web
```

- **Afterwards, the backend's CORS** still names the old site URL. Before you deploy the backend again,
  redeploy the web stack (it rewrites `/secret-fredrick/web/site-url`).
- **Deleting the backend** as well (`aws cloudformation delete-stack --stack-name secret-fredrick`)
  deletes the DynamoDB table and the Cognito user pool, with all groups and users. Take a backup first:
  `aws dynamodb create-backup --table-name SecretFredrick --backup-name final`.
- **Leftovers:**
  - The SAM artifact bucket (`aws-sam-cli-managed-default-…`) and its stack stay behind.
  - The old `/aws/lambda/secret-fredrick-*Function-*` log groups from before the 14-day log groups
    existed have no expiry. Delete them in CloudWatch Logs if you don't need them.
