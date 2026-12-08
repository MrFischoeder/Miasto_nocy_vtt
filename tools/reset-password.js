'use strict';
/*
 * Awaryjne ustawienie nowego hasła dla konta (np. gdy gracz zapomniał hasła).
 * Zatrzymaj serwer przed użyciem, bo działający serwer nadpisze plik bazy:
 *   sudo systemctl stop miasto-nocy
 *   sudo -u miasto DATA_DIR=/var/lib/miasto-nocy node tools/reset-password.js gracz@example.com
 *   sudo systemctl start miasto-nocy
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const who = process.argv[2];
if (!who) { console.error('Użycie: node tools/reset-password.js <e-mail lub nazwa gracza>'); process.exit(1); }
const file = path.join(path.resolve(process.env.DATA_DIR || path.join(__dirname, '..', 'data')), 'db.json');
const db = JSON.parse(fs.readFileSync(file, 'utf8'));
const k = String(who).trim().toLowerCase();
const hit = Object.entries(db.users).find(([, u]) => (u.email || '').toLowerCase() === k || u.login.toLowerCase() === k);
if (!hit) { console.error('Nie ma takiego konta.'); process.exit(1); }
const pass = crypto.randomBytes(6).toString('base64url');
const salt = crypto.randomBytes(16).toString('hex');
Object.assign(hit[1], { salt, hash: crypto.scryptSync(pass, salt, 64).toString('hex') });
for (const [t, s] of Object.entries(db.sessions)) if (s.uid === hit[0]) delete db.sessions[t];
fs.writeFileSync(file + '.tmp', JSON.stringify(db));
fs.renameSync(file + '.tmp', file);
console.log(`Nowe tymczasowe hasło dla „${hit[1].login}” (${hit[1].email || 'bez e-maila'}): ${pass}`);
console.log('Przekaż je graczowi – po zalogowaniu zmieni je w karcie „Konto”.');
