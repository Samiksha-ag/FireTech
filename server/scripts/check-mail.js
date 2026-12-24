// Checks the email settings: are they read, does Gmail accept the login, and
// does a test message go out. Uses server/.env (or ENV_FILE), the same as the
// server. Never prints the password.
//
//   npm run check-mail                      settings and the Gmail login only
//   npm run check-mail -- you@example.com   …and sends a test email there
import nodemailer from 'nodemailer';
import { loadConfig } from '../src/config/index.js';

const to = process.argv[2] ?? null;
const config = loadConfig();
const mask = (email) => String(email).replace(/^(.).*(@.*)$/, '$1***$2');

if (!config.smtp) {
  console.log('✗ Email settings were not found.');
  console.log('  server/.env needs all three of SMTP_HOST, SMTP_USER and SMTP_PASS (exact names, each on its own line, no spaces around =).');
  console.log('  Save the file, then run this again.');
  process.exit(1);
}
const { host, port, secure, user, pass, from } = config.smtp;
console.log(`✓ Settings read: ${host}:${port} (${secure ? 'SSL' : 'STARTTLS'}), user ${mask(user)}, password ${pass.length} characters`);
if (pass.length !== 16) console.log('  ! A Gmail App Password is exactly 16 letters. Check SMTP_PASS (the App Password, not the Gmail password).');

const transport = nodemailer.createTransport({ host, port, secure, auth: { user, pass }, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 });

function explain(err) {
  if (err.code === 'EAUTH' || /535|Username and Password not accepted/i.test(err.message)) {
    return [
      'Gmail refused the login.',
      '  - SMTP_USER must be the full FireTech Gmail address.',
      '  - SMTP_PASS must be the 16-letter App Password (myaccount.google.com/apppasswords), not the Gmail password.',
      '  - 2-Step Verification must be on for that Gmail. If in doubt, delete the App Password and make a new one.',
    ].join('\n');
  }
  if (['ETIMEDOUT', 'ECONNECTION', 'ESOCKET', 'ECONNREFUSED', 'ENOTFOUND', 'EDNS'].includes(err.code)) {
    return [
      `Could not reach ${host}:${port}.`,
      '  - Check the internet connection, and that SMTP_HOST is smtp.gmail.com and SMTP_PORT is 465.',
      '  - Some antivirus, college or office networks block mail ports: try a phone hotspot once.',
    ].join('\n');
  }
  return `${err.code ?? 'Error'}: ${err.message}`;
}

try {
  await transport.verify();
  console.log('✓ Gmail accepted the login.');
  if (to) {
    await transport.sendMail({ from, to, subject: 'FireTech test email', text: 'If you can read this, FireTech can send email.' });
    console.log(`✓ Test email sent to ${mask(to)}. Check the inbox and the Spam folder.`);
  } else {
    console.log('  To send a test message: npm run check-mail -- your@email.com');
  }
} catch (err) {
  console.log(`✗ ${explain(err)}`);
  process.exitCode = 1;
} finally {
  transport.close();
}
