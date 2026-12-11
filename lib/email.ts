// ---------------------------------------------------------------------------
// Transactional email.
//
// Resend is used when RESEND_API_KEY is present. Otherwise the message is
// written to the server log and, in non-production, returned to the caller as a
// "dev mailbox" link so the flow can be tested without an inbox.
// ---------------------------------------------------------------------------

export type Mail = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

export type MailResult = { delivered: boolean; provider: string; preview?: string };

export async function sendMail(mail: Mail): Promise<MailResult> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.ANTARA_EMAIL_FROM ?? 'Antara <hello@antara.health>';

  if (key) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: mail.to,
          subject: mail.subject,
          text: mail.text,
          html: mail.html,
        }),
      });
      if (!res.ok) {
        console.error('[antara] email provider rejected message', res.status, await res.text());
        return { delivered: false, provider: 'resend' };
      }
      return { delivered: true, provider: 'resend' };
    } catch (err) {
      console.error('[antara] email provider error', err);
      return { delivered: false, provider: 'resend' };
    }
  }

  const allowPreview =
    process.env.ANTARA_DEV_MAILBOX === '1' || process.env.NODE_ENV !== 'production';
  if (!allowPreview) {
    console.warn(
      '[antara] email not delivered: RESEND_API_KEY is not configured. Set it, or set ANTARA_DEV_MAILBOX=1 for a local-only preview.'
    );
    return { delivered: false, provider: 'none' };
  }

  console.log(`\n[antara] email to ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}\n`);
  return {
    delivered: false,
    provider: 'console',
    preview: mail.text,
  };
}
