# Sign-in email delivery

Secret Fredrick signs people in with Cognito's passwordless email one-time codes (`EMAIL_OTP`). SES is still
in the sandbox, where it can only deliver to verified addresses. So a Cognito **CustomEmailSender** trigger
sends the codes through Gmail SMTP instead, and they reach any address. The sign-in flow and UI are
unchanged.

## How it works

```mermaid
sequenceDiagram
  participant B as Browser (/signin)
  participant C as Cognito user pool
  participant K as KMS key<br/>alias/secret-fredrick-cognito-sender
  participant L as EmailSenderFunction
  participant S as SSM /secret-fredrick/gmail-app-password
  participant G as smtp.gmail.com:465
  B->>C: InitiateAuth (USER_AUTH, EMAIL_OTP)
  C->>K: Encrypt the 6-digit code
  C->>L: CustomEmailSender_Authentication {code: ciphertext, email}
  L->>K: Decrypt (AWS Encryption SDK, KmsKeyringNode)
  L->>S: GetParameter WithDecryption (once per cold start)
  L->>G: SMTP AUTH + send "Your Secret Fredrick code: 123456"
  G-->>B: email in the inbox
  B->>C: RespondToAuthChallenge (code) → tokens
```

- **Trigger:** `infra/template.yaml` sets `UserPool.LambdaConfig.CustomEmailSender` (`V1_0`) and `KMSKeyID`.
  `EmailConfiguration` (SES, `DEVELOPER`) is unchanged; Cognito stops using it while the trigger is set.
- **Triggers handled:**
  - `CustomEmailSender_Authentication` (sign-in code), `CustomEmailSender_SignUp` and
    `CustomEmailSender_ResendCode` all get the same email.
  - Any other trigger is logged by name and ignored.
- **Code:** `api/src/emailSender.ts`; the email template is `api/src/lib/codeEmail.ts`.
- **The email:**
  - From and Reply-To: `Secret Fredrick <secretfredrick.wemakedevs@gmail.com>`.
  - Subject: `Your Secret Fredrick code: 123456`.
  - Plain text plus inline-styled HTML in the brand colours.
  - No images or tracking. The only link is the site URL.
- **Logs** (`/aws/lambda/secret-fredrick/email-sender`, 14 days) hold only the trigger source, the masked
  address (`s***@gmail.com`) and the SMTP messageId. They never contain the code or the password. On failure
  the function logs the SMTP error and throws, so Cognito reports the failure to the browser. The alarm
  `secret-fredrick-email-sender-errors` emails you.
- **Permissions:**
  - Cognito may only `kms:Encrypt` with the key, and only for this account's user pools. The exact pool ARN
    can't be named, because the pool already references the key and CloudFormation rejects the circular
    dependency.
  - The function's role may only `kms:Decrypt` it.
  - The role may `ssm:GetParameter` on the one parameter, and `kms:Decrypt` only via SSM, for that
    parameter (the `aws/ssm` key).

## Gmail limits

- A regular Gmail account can send about **500 messages a day**, counted over a rolling 24 hours. Past that,
  Gmail refuses with `550 5.4.5 Daily user sending limit exceeded` for up to 24 hours.
- **When the limit is hit:**
  - The function throws, so the person sees Cognito's "couldn't send the code" error and can retry later.
  - CloudWatch logs `send failed` with that message, and the alarm fires.
- **Other failure modes:**
  - Gmail may also block sign-ins that look unusual (`534`/`535`, "Please log in via your web browser",
    "Application-specific password required"). Open the sender inbox, approve the security alert, and check
    that 2-Step Verification and the app password are still valid.
  - Codes from a fresh Gmail account can land in spam at first. Ask testers to mark the first one "Not spam".
- **Scale:** this is fine for a hackathon and friends groups (a sign-in is one email). For more volume, move
  to SES with your own domain (below).

## Rotating the app password

```bash
# Create a new app password at https://myaccount.google.com/apppasswords (signed in as the sender),
# then store it without echoing it:
read -rs PASS && aws ssm put-parameter --region ap-south-1 --name /secret-fredrick/gmail-app-password \
  --type SecureString --value "$PASS" --overwrite && unset PASS
```

- **When it takes effect:** the function reads the password once per cold start, so new containers pick it up
  on their own (warm ones are recycled within minutes to hours).
- **To switch over right away:** force fresh containers by changing the function's configuration:

  ```bash
  F=$(aws cloudformation describe-stack-resource --region ap-south-1 --stack-name secret-fredrick \
    --logical-resource-id EmailSenderFunction --query StackResourceDetail.PhysicalResourceId --output text)
  aws lambda update-function-configuration --region ap-south-1 --function-name "$F" \
    --description "Cognito CustomEmailSender (password rotated $(date -u +%F))"
  ```

  The next `deploy-api.sh` puts the description back, which is harmless.
- **Finally:** revoke the old app password in the Google account.

## Switching back to SES later

Once SES production access is granted (see [ses-production-access.md](ses-production-access.md)) and you
have a domain:

1. Verify the domain in SES with Easy DKIM, and add the DNS records SES gives you:
   `aws sesv2 create-email-identity --region ap-south-1 --email-identity yourdomain.in`.
2. In `infra/samconfig.toml`, set `SesIdentityArn=arn:aws:ses:ap-south-1:065948378116:identity/yourdomain.in`
   and `SesFromEmail=codes@yourdomain.in`.
3. In `infra/template.yaml`, remove `LambdaConfig` (`CustomEmailSender` and `KMSKeyID`) from `UserPool`.
   Optionally also remove `EmailSenderFunction`, `EmailSenderInvokePermission`, `EmailSenderLogs`,
   `EmailSenderErrorsAlarm`, `SenderKey` and `SenderKeyAlias`. A deleted KMS key waits 7–30 days before it is
   destroyed and is billed until then.
4. Run `bash scripts/deploy-api.sh`. Cognito sends through SES again, with no Gmail limit and with DKIM.
5. Point the SES bounce and complaint notifications at the new identity:
   `aws ses set-identity-notification-topic --identity yourdomain.in --notification-type Bounce --sns-topic <AlarmTopicArn>`,
   and the same with `--notification-type Complaint`.

## Costs

| Item | Monthly |
|---|---|
| KMS customer-managed key | ≈ $1.00 (+ $0.03 per 10,000 requests; each code is one Encrypt and one Decrypt) |
| Lambda (256 MB, ~1 s per email) | ≈ $0, well inside the free tier |
| SSM SecureString (standard parameter, `aws/ssm` key) | $0 |
| CloudWatch logs and the extra alarm | $0 (inside the always-free tier) |
| Gmail | $0 |
