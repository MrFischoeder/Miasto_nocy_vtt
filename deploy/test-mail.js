// List testowy z ustawieniami z /etc/miasto-nocy/env:  node /opt/miasto-nocy/deploy/test-mail.js adres@przyklad.pl
const fs = require('fs'), path = require('path');
const nodemailer = require(path.join(__dirname, '..', 'node_modules', 'nodemailer'));
const env = {};
for (const l of fs.readFileSync(process.env.ENV_FILE || '/etc/miasto-nocy/env', 'utf8').split('\n')) {
  const m = l.match(/^(\w+)="(.*)"$/); if (m) env[m[1]] = m[2].replace(/\\(["\\])/g, '$1');
}
const to = process.argv[2];
if (!to || !env.SMTP_HOST) { console.error(to ? 'Brak SMTP_HOST w ustawieniach.' : 'Podaj adres odbiorcy.'); process.exit(1); }
const port = +(env.SMTP_PORT || 587);
const t = nodemailer.createTransport({ host: env.SMTP_HOST, port, secure: port === 465, requireTLS: port !== 465, auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } });
t.sendMail({ from: env.MAIL_FROM, to, subject: 'Miasto Nocy – test poczty', text: `Poczta działa. Linki w listach będą prowadzić na ${env.PUBLIC_URL}.` })
  .then(i => console.log('Wysłano list testowy na', to, '(' + i.response + ')'), e => { console.error('Nie wysłano:', e.message); process.exit(1); });
