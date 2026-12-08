/* Składa instrukcję MG: zrzuty z out/shots → zmniejszone JPG w out/img, potem instrukcja.html → docs/Miasto_Nocy_instrukcja_MG.pdf.
   Uruchamiaj po zrzuty.js (npm run instrukcja robi oba kroki). */
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const OUT = path.join(__dirname, 'out'), SH = path.join(OUT, 'shots'), IMG = path.join(OUT, 'img');
const PDF = path.join(__dirname, '..', '..', 'docs', 'Miasto_Nocy_instrukcja_MG.pdf');
// bardzo długie zrzuty przycinamy od góry (px w pliku źródłowym)
const CROP = { 'katalog.png': 1650, 'zasady.png': 1500, 'telefon.png': 1700 };
(async () => {
  fs.mkdirSync(IMG, { recursive: true });
  const br = await chromium.launch(), p = await br.newPage();
  for (const f of fs.readdirSync(SH).filter(f => f.endsWith('.png'))) {
    const b64 = fs.readFileSync(path.join(SH, f)).toString('base64');
    const jpg = await p.evaluate(async ([b64, maxH]) => {
      const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
      const h = Math.min(im.height, maxH || im.height), k = Math.min(1, 1800 / im.width);
      const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(h * k);
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, im.width, h, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.86).split(',')[1];
    }, [b64, CROP[f]]);
    fs.writeFileSync(path.join(IMG, f.replace(/\.png$/, '.jpg')), Buffer.from(jpg, 'base64'));
  }
  await p.goto('file://' + path.join(__dirname, 'instrukcja.html'), { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  const over = await p.$$eval('.pg', l => l.map((e, i) => [i + 1, e.scrollHeight - e.clientHeight]).filter(x => x[1] > 2));
  if (over.length) console.warn('Uwaga: treść wychodzi poza stronę (nr strony, px):', JSON.stringify(over));
  const miss = await p.$$eval('img', l => l.filter(i => !i.naturalWidth).map(i => i.getAttribute('src')));
  if (miss.length) console.warn('Brak obrazków:', miss.join(', '));
  await p.pdf({ path: PDF, format: 'A4', printBackground: true, preferCSSPageSize: true });
  await br.close();
  console.log('Gotowe:', path.relative(process.cwd(), PDF));
})().catch(e => { console.error(e); process.exit(1); });
