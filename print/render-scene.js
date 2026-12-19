// Renders the website's 3D drying-rack scene at print resolution.
// Usage: node print/render-scene.js <siteUrl> <out.png> <widthPx> <heightPx>
const { chromium } = require('playwright');
(async () => {
  const [url, out, w = 3400, h = 3600] = process.argv.slice(2);
  const scale = 5, W = Math.round(w / scale), H = Math.round(h / scale);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: scale });
  // lift the canvas resolution cap so the render is print-sharp
  await p.route('**/voyage.js', async (route) => {
    const res = await route.fetch();
    const body = (await res.text()).replace('Math.min(window.devicePixelRatio || 1, mobile ? 1.75 : 1.5)', 'window.devicePixelRatio')
      .replace('2.2 / uRes.y', '10.0 / uRes.y').replace(/5\.0 \/ uRes\.x/g, '20.0 / uRes.x');
    route.fulfill({ response: res, body });
  });
  await p.goto(url, { waitUntil: 'networkidle' });
  await p.addStyleTag({ content: '.nav,.chapters,.voyage-hud,.voyage-rail,.voyage-cue,.voyage-shade,.mobile-cart{display:none!important}' });
  await p.evaluate(() => { const v = document.getElementById('top'); scrollTo(0, v.offsetTop + (v.offsetHeight - innerHeight) * 0.97); });
  await p.waitForTimeout(4000);
  await p.locator('.voyage-stage').screenshot({ path: out });
  await b.close();
})();
