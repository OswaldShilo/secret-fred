# SES: sandbox now, production access later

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

Verified so far: `oswaldshiloo@gmail.com`, `oswald@thinkroot.in`. `roycenirangeorge007@gmail.com` is pending
until Royce clicks the link.

Verifying a tester only lets SES deliver **to** them. It does not let anyone send **as** them.

## Request production access

Console: SES → ap-south-1 → Account dashboard → **Request production access**. Or from the CLI:

```bash
aws sesv2 put-account-details --region ap-south-1 \
  --production-access-enabled \
  --mail-type TRANSACTIONAL \
  --website-url "https://<SiteUrl from the secret-fredrick-web stack>" \
  --contact-language EN \
  --additional-contact-email-addresses oswaldshiloo@gmail.com \
  --use-case-description "$(cat <<'EOF'
Secret Fredrick is a Secret Santa web app for groups of friends in different Indian cities. Amazon Cognito
sends every email through this SES account; we send nothing else.

What we send: only one-time sign-in and sign-up codes (Cognito EMAIL_OTP and email verification). The
person asks for each code themselves by typing their email address on our sign-in page. Each email is
plain text: "Your Secret Fredrick code is 123456". No marketing, no newsletters, no attachments, no links
to third parties.

Recipients: only people who sign in to the app themselves. We never import, buy or upload address lists.
Groups are small (about 5 to 30 people), so we expect fewer than 300 emails a day and under 5,000 a
month, with short peaks around group sign-ups in December.

Bounces and complaints: Cognito does not retry sign-in codes. A bounced address cannot finish sign-in, so
it never gets a second email unless the person asks again. We watch the SES reputation dashboard, and we
will add an SNS notification for bounces and complaints and suppress those addresses (the SES
account-level suppression list is on for BOUNCE and COMPLAINT).

Unsubscribing: these are transactional emails sent only when the person asks for a code, so there is no
mailing list to leave. Deleting their account stops all email.

Sending identity: the verified address oswaldshiloo@gmail.com today. We will move to a verified domain
with DKIM (Easy DKIM) and a custom MAIL FROM before launch.
EOF
)"
```

Before sending it:

1. Turn on the account-level suppression list (the request text promises it):
   `aws sesv2 put-account-suppression-attributes --region ap-south-1 --suppressed-reasons BOUNCE COMPLAINT`
2. Prefer a domain identity with Easy DKIM over a Gmail address. Gmail's DMARC policy makes mail "from
   @gmail.com" sent through SES likely to land in spam. After verifying the domain, point the backend
   at it: set `SesIdentityArn` and `SesFromEmail` (for example `codes@yourdomain`) in `infra/samconfig.toml`
   and run `bash scripts/deploy-api.sh`.

AWS usually answers within 24 hours. A refusal normally asks for more detail about bounce handling; answer in
the same case.
