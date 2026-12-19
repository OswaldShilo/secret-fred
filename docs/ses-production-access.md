# SES: sandbox now, production access later

> **Status:** the production-access request was submitted on 2026-12-19 and is in review (`PENDING`). Until
> it is approved, sign-in codes go out through Gmail SMTP, not SES. See [email-delivery.md](email-delivery.md).

Cognito sends the sign-in codes through SES (`EmailSendingAccount: DEVELOPER`, From `oswaldshiloo@gmail.com`).
The SES account in ap-south-1 is still in the **sandbox**. Two consequences:

- Codes only reach **verified** addresses. Anyone else who signs up gets no email and can't sign in.
- At most 200 emails per 24 hours and 1 per second.

That is fine for a demo with a handful of testers. For real friends groups, request production access (below).

## Verify a demo tester (sandbox)

Each tester's address has to be verified once. The tester then gets an email from AWS and clicks the link; it
expires after 24 hours.

```bash
aws sesv2 create-email-identity --region ap-south-1 --email-identity friend@example.com \
  --tags Key=project,Value=secret-fredrick
# check: "VerifiedForSendingStatus": true once they've clicked
aws sesv2 get-email-identity --region ap-south-1 --email-identity friend@example.com \
  --query '{verified:VerifiedForSendingStatus,status:VerificationStatus}'
# list everyone verified so far
aws sesv2 list-email-identities --region ap-south-1 \
  --query 'EmailIdentities[?IdentityType==`EMAIL_ADDRESS`].[IdentityName,VerificationStatus]' --output table
# remove a tester later
aws sesv2 delete-email-identity --region ap-south-1 --email-identity friend@example.com
```

Verified so far: `oswaldshiloo@gmail.com`, `oswald@thinkroot.in`, `roycenirangeorge007@gmail.com`.

Verifying a tester only lets SES deliver **to** them. It does not let anyone send **as** them.

## Request production access

Console: SES → ap-south-1 → Account dashboard → **Request production access**. Or the exact CLI call:

```bash
aws sesv2 put-account-details --region ap-south-1   --production-access-enabled   --mail-type TRANSACTIONAL   --website-url "https://d1ac0c5tbxnpt.cloudfront.net"   --contact-language EN   --additional-contact-email-addresses secretfredrick.wemakedevs@gmail.com   --use-case-description "Secret Fredrick (https://d1ac0c5tbxnpt.cloudfront.net) is a Secret Santa web app for small groups of friends in India, built for the WeMakeDevs x AWS Winter Hacks. Amazon Cognito sends all of our email through this account; we send nothing else. What we send: one-time sign-in codes only (Cognito passwordless EMAIL_OTP and sign-up verification). A code is sent only when the person types their own email address on our sign-in page and asks for it. Each message is short and transactional (\"Your Secret Fredrick code: 123456\", expires in 3 minutes), with no marketing, no newsletters, no attachments and no tracking. Recipients: only people who request a code themselves; we never import, buy or upload address lists. Volume: groups are 5 to 30 people, so we expect under 300 emails a day and under 5,000 a month, peaking around December. Bounces and complaints: we handle them through SES notifications (bounce and complaint events to an SNS topic that alerts us), with the account-level suppression list enabled for BOUNCE and COMPLAINT so we never email those addresses again. Cognito does not retry codes, and an address that bounces cannot complete sign-in. Unsubscribe: these emails are sent only on the person's own request, so there is no list to leave. Sending identity: today a verified address; we will move to a verified domain with DKIM before wider launch."
```

Before sending it:

1. The request text promises suppression and notifications for bounces and complaints. Both were set up
   on 2026-12-19:
   `aws sesv2 put-account-suppression-attributes --region ap-south-1 --suppressed-reasons BOUNCE COMPLAINT`
   and `aws ses set-identity-notification-topic --identity oswaldshiloo@gmail.com --notification-type Bounce|Complaint --sns-topic <AlarmTopicArn>`.
   The topic policy that lets SES publish (`AlarmTopicSesPolicy`) is in `infra/template.yaml`.
2. Prefer a domain identity with Easy DKIM over a Gmail address. Gmail's DMARC policy makes mail "from
   @gmail.com" sent through SES likely to land in spam. After verifying the domain, point the backend
   at it: set `SesIdentityArn` and `SesFromEmail` (for example `codes@yourdomain`) in `infra/samconfig.toml`
   and run `bash scripts/deploy-api.sh`.

AWS usually answers within 24 hours. A refusal normally asks for more detail about bounce handling; answer in
the same case.
