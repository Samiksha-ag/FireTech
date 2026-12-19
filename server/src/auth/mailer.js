// Outgoing email, only for password resets. SMTP when configured (Gmail works
// with an App Password); in development without SMTP the message goes to the
// log instead, so the flow can be tried locally. In production without SMTP,
// reset is switched off rather than pretending to send.
import nodemailer from 'nodemailer';

/**
 * @param {object} a
 * @param {{ host, port, secure, user, pass, from } | null} a.smtp
 * @param {boolean} a.production
 * @param {object} a.log
 * @returns {{ enabled: boolean, send(msg: { to: string, subject: string, text: string, html: string }): Promise<void> }}
 */
export function createMailer({ smtp, production, log }) {
  if (smtp) {
    const transport = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: { user: smtp.user, pass: smtp.pass },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
    return {
      enabled: true,
      async send(msg) {
        await transport.sendMail({ from: smtp.from, ...msg });
      },
    };
  }
  if (!production) {
    return {
      enabled: true,
      async send(msg) {
        log.info('email not sent (no SMTP in development); here it is', { to: msg.to, subject: msg.subject, text: msg.text });
      },
    };
  }
  return {
    enabled: false,
    async send() {
      throw new Error('email is not configured');
    },
  };
}

/** A disabled mailer, for tests and setups without email. */
export const NO_MAILER = Object.freeze({ enabled: false, send: async () => {} });
