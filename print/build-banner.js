// Builds the 7 ft x 3 ft shop banner (84 x 36 in, landscape).
// Usage:
//   node print/build-banner.js            (uses the defaults below)
//   PHONE="+91 98765 43210" node print/build-banner.js
// Outputs print/out/banner-7x3ft.pdf (vector text) and print/out/banner-7x3ft-100dpi.jpg
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const QRCode = require('qrcode');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(__dirname, 'out');
const SITE = process.env.SITE_URL || 'https://muthunagarkaruvadu-production.up.railway.app';
const PHONE = process.env.PHONE || '';           // WhatsApp number to print, e.g. "+91 98765 43210"
const SCENE = process.env.SCENE || path.join(OUT, 'scene.png');

// Reuse the website's own fish illustrations from public/app.js
const app = fs.readFileSync(path.join(ROOT, 'public/app.js'), 'utf8');
const artSrc = app.slice(app.indexOf('  function shade('), app.indexOf('  const visual ='));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const art = new Function('esc', artSrc + '; return art;')(esc);

const products = JSON.parse(fs.readFileSync(path.join(ROOT, 'catalog.default.json'), 'utf8')).filter((p) => p.inStock !== false).slice(0, 8);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const qr = await QRCode.toString(SITE, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#0b2a3c', light: '#00000000' } });
  const scene = 'data:image/png;base64,' + fs.readFileSync(SCENE).toString('base64');

  const tiles = products.map((p) => {
    const v = p.variants[0];
    return `<div class="tile">
      <div class="art">${art(p)}</div>
      <div class="ta">${esc(p.tamil)}</div>
      <div class="en">${esc(p.english)}</div>
      <div class="price"><span>${esc(v.label)}</span><b>₹${v.price}</b></div>
    </div>`;
  }).join('');

  const html = `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,600;0,9..144,800;1,9..144,400&family=Manrope:wght@500;700;800&family=Noto+Sans+Tamil:wght@600;800&display=swap" rel="stylesheet">
<style>
  @page { size: 84in 36in; margin: 0; }
  :root { --navy:#0b2a3c; --sea:#12506b; --sand:#f6efe2; --pearl:#fbf8f2; --gold:#e8a317; --sunset:#e2673a; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 84in; height: 36in; }
  body { font-family: Manrope, sans-serif; color: var(--pearl); background: var(--navy); overflow: hidden; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .banner { position: relative; width: 84in; height: 36in; display: grid; grid-template-columns: 50in 34in; }

  /* ---------------- left: brand + products ---------------- */
  .left { position: relative; padding: 1.5in 2.4in 1.5in 2.6in; display: flex; flex-direction: column; gap: .7in;
    background: radial-gradient(60in 30in at 0% 0%, #12506b 0%, transparent 60%), linear-gradient(160deg, #0f3b52, #08202f); overflow: hidden; }
  .left::after { content: ''; position: absolute; inset: auto -2in -1.2in -2in; height: 3.2in; opacity: .18;
    background: radial-gradient(3in 1in at 25% 0, transparent 60%, #fff 61%, transparent 64%), radial-gradient(3in 1in at 75% 0, transparent 60%, #fff 61%, transparent 64%); }
  .brand { display: flex; align-items: center; gap: 1.1in; }
  .mark { width: 5.6in; height: 5.6in; flex: none; }
  .name { font-family: Fraunces, serif; font-weight: 800; font-size: 4.1in; line-height: .95; letter-spacing: -.02em; }
  .tamil { font-family: 'Noto Sans Tamil', sans-serif; font-weight: 800; font-size: 1.9in; color: var(--gold); margin-top: .3in; line-height: 1.2; }
  .tag { display: flex; align-items: baseline; gap: .6in; font-size: 1.25in; font-weight: 700; color: rgba(251,248,242,.88); }
  .tag em { font-family: Fraunces, serif; font-style: italic; font-weight: 400; font-size: 1.75in; color: var(--sunset); white-space: nowrap; }
  .grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); grid-template-rows: repeat(2, minmax(0, 1fr)); gap: .55in; flex: 1; min-height: 0; }
  .tile { background: var(--sand); color: var(--navy); border-radius: .55in; padding: .35in .45in .45in; display: flex; flex-direction: column; align-items: center; text-align: center; box-shadow: 0 .2in .5in rgba(0,0,0,.25); }
  .art { width: 100%; flex: 1; min-height: 0; border-radius: .35in; background: linear-gradient(180deg, #f3e4c6, #e7d3ab); display: grid; place-items: center; padding: .15in .3in; }
  .art svg { width: 100%; height: 100%; }
  .ta { font-family: 'Noto Sans Tamil', sans-serif; font-weight: 800; font-size: .94in; margin-top: .25in; line-height: 1.15; white-space: nowrap; }
  .en { font-size: .68in; font-weight: 700; color: #4f5c62; margin: .04in 0 .3in; }
  .price { display: flex; align-items: baseline; gap: .25in; background: var(--navy); color: var(--pearl); border-radius: 1in; padding: .16in .55in; }
  .price span { font-size: .62in; font-weight: 700; opacity: .8; }
  .price b { font-family: Fraunces, serif; font-size: 1.1in; color: var(--gold); }
  .badges { display: flex; gap: .5in; }
  .badge { flex: 1; display: flex; align-items: center; justify-content: center; gap: .3in; border: .05in solid rgba(232,163,23,.65); border-radius: 1in; padding: .3in .4in; font-size: .78in; font-weight: 800; white-space: nowrap; }
  .badge i { width: .55in; height: .55in; border-radius: 50%; background: var(--gold); flex: none; display: grid; place-items: center; font-style: normal; color: var(--navy); font-size: .4in; }

  /* ---------------- right: 3D drying-rack scene + order card ---------------- */
  .right { position: relative; background: #f2a848 url('${scene}') center / cover no-repeat; }
  .hello { position: absolute; left: 0; right: 0; top: 20.9in; text-align: center; color: var(--navy); }
  .hello h2 { font-family: Fraunces, serif; font-weight: 800; font-size: 2.45in; line-height: .95; letter-spacing: -.02em; }
  .hello h2 em { font-style: italic; font-weight: 400; color: #b5481f; }
  .order { position: absolute; left: 2.2in; right: 2.2in; bottom: 1.9in; background: var(--pearl); color: var(--navy); border-radius: .7in;
    padding: .7in .8in; display: grid; grid-template-columns: 6.2in 1fr; gap: .8in; align-items: center; box-shadow: 0 .3in .9in rgba(80,40,0,.35); }
  .qr { width: 6.2in; height: 6.2in; padding: .3in; background: #fff; border-radius: .3in; border: .06in solid var(--navy); }
  .qr svg { width: 100%; height: 100%; display: block; }
  .order h3 { font-family: Fraunces, serif; font-size: 1.55in; line-height: 1; margin-bottom: .3in; }
  .order p { font-size: .72in; font-weight: 700; line-height: 1.3; color: #33444b; }
  .wa { display: inline-flex; align-items: center; gap: .3in; margin-top: .35in; background: #1fa855; color: #fff; border-radius: 1in; padding: .2in .55in .2in .35in; font-size: .95in; font-weight: 800; white-space: nowrap; }
  .wa svg { width: .95in; height: .95in; }
  .bulk { margin-top: .35in; font-size: .62in !important; color: #6a5a3e !important; }
</style></head><body>
<div class="banner">
  <section class="left">
    <div class="brand">
      <svg class="mark" viewBox="0 0 48 48"><circle cx="24" cy="24" r="23" fill="#f6efe2"/><circle cx="24" cy="24" r="20.5" fill="#0b2a3c"/><circle cx="24" cy="24" r="16" fill="none" stroke="#e8a317" stroke-width="1.2" stroke-dasharray="2 3"/><path d="M10 25c5-7 15-9 22-4l6-4c-1 4-1 8 0 12l-6-4c-7 5-17 3-22-4z" fill="#f6efe2"/><circle cx="15.5" cy="24" r="1.4" fill="#0b2a3c"/></svg>
      <div><div class="name">Muthunagar Karuvadu</div><div class="tamil">முத்துநகர் கருவாடு</div></div>
    </div>
    <div class="tag"><span>Traditional sun-dried fish from Thoothukudi</span><em>· the slow way.</em></div>
    <div class="grid">${tiles}</div>
    <div class="badges">
      <div class="badge"><i>✓</i>No chemicals</div>
      <div class="badge"><i>✓</i>Fish · Salt · Sun</div>
      <div class="badge"><i>✓</i>All-India delivery</div>
      <div class="badge"><i>✓</i>UPI &amp; Cash on delivery</div>
    </div>
  </section>
  <section class="right">
    <div class="hello"><h2>Dried on the shore,<br><em>packed for you.</em></h2></div>
    <div class="order">
      <div class="qr">${qr}</div>
      <div>
        <h3>Scan to order online</h3>
        <p>Pick your karuvadu, pay by UPI or cash on delivery, and track your parcel.</p>
        ${PHONE ? `<div class="wa"><svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1c-.2.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4a.5.5 0 0 0 0-.4l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.1 5.1 0 0 0 1.1 2.7 11.7 11.7 0 0 0 4.5 4c1.7.7 2.3.8 3.2.7a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .1-1.3c0-.1-.2-.2-.4-.3z"/></svg>${esc(PHONE)}</div>` : ''}
        <p class="bulk">Bulk &amp; restaurant orders welcome</p>
      </div>
    </div>
  </section>
</div>
</body></html>`;

  const htmlPath = path.join(OUT, 'banner.html');
  fs.writeFileSync(htmlPath, html);

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 84 * 96, height: 36 * 96 }, deviceScaleFactor: 100 / 96 });
  await page.goto('file://' + htmlPath, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: path.join(OUT, 'banner-7x3ft.pdf'), width: '84in', height: '36in', printBackground: true, pageRanges: '1' });
  const png = path.join(OUT, 'banner-7x3ft-100dpi.png');
  await page.screenshot({ path: png });
  await browser.close();
  execFileSync('convert', [png, '-quality', '92', '-density', '100', '-units', 'PixelsPerInch', path.join(OUT, 'banner-7x3ft-100dpi.jpg')]);
  fs.unlinkSync(png);
  console.log('done');
})();
