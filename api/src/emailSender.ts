// Cognito CustomEmailSender trigger: Cognito hands us the one-time code encrypted with our KMS key; we
// decrypt it and send it through Gmail SMTP, so codes reach any address while SES is in the sandbox.
// See docs/email-delivery.md. Never log the code or the app password; log the address only masked.
import { buildClient, CommitmentPolicy, KmsKeyringNode } from '@aws-crypto/client-node';
import { GetParameterCommand, SSMClient } from '@aws-sdk/client-ssm';
import nodemailer from 'nodemailer';
import { codeEmail, maskEmail } from './lib/codeEmail';

interface CustomEmailSenderEvent {
  triggerSource: string;
  userPoolId: string;
  request: { code?: string | null; userAttributes?: Record<string, string> };
}

const SEND = new Set([
  'CustomEmailSender_Authentication',
  'CustomEmailSender_SignUp',
  'CustomEmailSender_ResendCode',
]);
const {
  KEY_ARN = '',
  SENDER_EMAIL = '',
  SITE_URL = '',
  APP_PASSWORD_PARAM = '/secret-fredrick/gmail-app-password',
} = process.env;

const { decrypt } = buildClient(CommitmentPolicy.REQUIRE_ENCRYPT_ALLOW_DECRYPT);
const keyring = new KmsKeyringNode({ keyIds: [KEY_ARN] });
const ssm = new SSMClient({});

// The app password is read once per cold start. Rotating it = update the SSM parameter; new containers pick it up.
let transport: nodemailer.Transporter | undefined;
async function mailer() {
  if (!transport) {
    const out = await ssm.send(new GetParameterCommand({ Name: APP_PASSWORD_PARAM, WithDecryption: true }));
    const pass = (out.Parameter?.Value ?? '').replace(/\s+/g, ''); // Google shows app passwords in groups of 4
    if (!pass) throw new Error(`SSM parameter ${APP_PASSWORD_PARAM} is empty`);
    transport = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user: SENDER_EMAIL, pass },
      connectionTimeout: 4000,
      greetingTimeout: 4000,
      socketTimeout: 6000,
    });
  }
  return transport;
}

export const handler = async (event: CustomEmailSenderEvent): Promise<void> => {
  const trigger = event.triggerSource;
  if (!SEND.has(trigger)) {
    console.log(JSON.stringify({ msg: 'ignored', trigger }));
    return;
  }
  const to = event.request.userAttributes?.email ?? '';
  const masked = maskEmail(to);
  if (!to || !event.request.code) throw new Error(`${trigger}: the event has no email or no code`);

  const { plaintext } = await decrypt(keyring, Buffer.from(event.request.code, 'base64'));
  const { subject, text, html, attachments } = codeEmail(plaintext.toString('utf8'), SITE_URL);
  const from = `Secret Fredrick <${SENDER_EMAIL}>`;

  try {
    // A unique entity id stops Gmail from collapsing every code email into one thread.
    const headers = { 'X-Entity-Ref-ID': `${Date.now()}-${Math.random().toString(36).slice(2)}` };
    const info = await (await mailer()).sendMail({ from, replyTo: from, to, subject, text, html, attachments, headers });
    console.log(JSON.stringify({ msg: 'sent', trigger, to: masked, messageId: info.messageId }));
  } catch (e) {
    transport = undefined; // bad password or dropped connection: rebuild it on the next call
    // nodemailer's messages carry the SMTP reply (e.g. "535-5.7.8 Username and Password not accepted"),
    // never the password, the code or the full address.
    console.error(
      JSON.stringify({ msg: 'send failed', trigger, to: masked, error: (e as Error).message.slice(0, 300) }),
    );
    throw e;
  }
};
