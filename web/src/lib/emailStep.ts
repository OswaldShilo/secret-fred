// The last step of onboarding: email, then the one-time code, in place (no sign-in wall).
// Used by the create wizard (step 5) and the join page. Calls onDone() once signed in.
import { authMessage, localAuthEnabled, localDevSignIn, pendingFlow, resendCode, startEmailSignIn, submitCode } from './auth';
import { ICON, esc, toast } from './ui';

export function emailStepHTML(lead: string) {
  return `<div class="email-step" id="emailStep">
    <form id="esEmail" class="wiz-fields" autocomplete="on">
      <div class="field"><label for="esEmailIn">Your email</label><input class="input" id="esEmailIn" type="email" required autocomplete="email" inputmode="email" placeholder="you@example.com"></div>
      <p class="muted wiz-note">${esc(lead)}</p>
      <button class="btn btn-red btn-block" type="submit">Email me a code</button>
    </form>
    <form id="esCode" class="wiz-fields" autocomplete="off" hidden>
      <div class="field"><label for="esCodeIn">The code we emailed you</label><input class="input otp-input" id="esCodeIn" required inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,8}" maxlength="8" placeholder="••••••"></div>
      <p class="muted wiz-note" id="esSent"></p>
      <button class="btn btn-red btn-block" type="submit">Confirm</button>
      <div class="es-links"><button class="link-btn" type="button" id="esResend">Send a new code</button><button class="link-btn" type="button" id="esRestart">Use another email</button></div>
    </form>
    <p class="muted wiz-error" id="esMsg" aria-live="polite"></p>
  </div>`;
}

/** Wire up the step rendered by emailStepHTML(). */
export function mountEmailStep(onDone: () => Promise<void> | void) {
  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const emailF = $<HTMLFormElement>('esEmail');
  const codeF = $<HTMLFormElement>('esCode');
  const msg = $('esMsg');
  const showCode = () => {
    emailF.hidden = true;
    codeF.hidden = false;
    $('esSent').innerHTML = `Sent to <b>${esc(pendingFlow()?.email ?? '')}</b>. It can take a minute.`;
    $<HTMLInputElement>('esCodeIn').focus();
  };
  const busy = async (form: HTMLFormElement, fn: () => Promise<void>) => {
    const btn = form.querySelector('button[type=submit]') as HTMLButtonElement;
    btn.disabled = true;
    msg.textContent = '';
    try {
      await fn();
    } catch (e) {
      if ((e as Error).name === 'NeedsOtp') {
        showCode();
        msg.textContent = (e as Error).message;
      } else msg.textContent = authMessage(e);
    } finally {
      btn.disabled = false;
    }
  };
  emailF.addEventListener('submit', (e) => {
    e.preventDefault();
    busy(emailF, async () => {
      const email = $<HTMLInputElement>('esEmailIn').value;
      if (localAuthEnabled()) {
        // local development with the mock API: no real email is sent
        localDevSignIn(email);
        await onDone();
        return;
      }
      await startEmailSignIn(email);
      showCode();
    });
  });
  codeF.addEventListener('submit', (e) => {
    e.preventDefault();
    busy(codeF, async () => {
      await submitCode($<HTMLInputElement>('esCodeIn').value);
      await onDone();
    });
  });
  $('esResend').addEventListener('click', () =>
    busy(codeF, async () => {
      await resendCode();
      toast('A new code is on its way.', ICON.info);
    }),
  );
  $('esRestart').addEventListener('click', () => {
    sessionStorage.removeItem('sf-signin-flow');
    codeF.hidden = true;
    emailF.hidden = false;
    msg.textContent = '';
  });
  if (pendingFlow()) showCode();
}
