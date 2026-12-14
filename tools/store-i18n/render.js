const { chromium } = require('playwright');
const OUT = process.argv[2];
const path = require('path');
const data = require(path.join(__dirname, 'captions.json'));
const locales = Object.keys(data).filter((k) => !k.startsWith('_'));
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const base = 'http://localhost:8123/tools/store-i18n/';
  // 地球 (1 回だけ)
  let p = await b.newPage({ viewport: { width: 690, height: 690 } });
  await p.goto(base + 'globe.html');
  await p.waitForFunction(() => window.__ready, null, { timeout: 120000 });
  await p.screenshot({ path: `${OUT}/globe.png`, omitBackground: true });
  await p.close();
  require('fs').copyFileSync(`${OUT}/globe.png`, path.join(__dirname, '../../.store-raw/globe.png'));
  const report = [];
  for (const loc of locales) {
    const c = data[loc];
    const fontOk = [];
    for (let n = 1; n <= 5; n++) {
      p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
      await p.goto(`${base}shot.html?locale=${loc}&n=${n}&img=/.store-raw/${c.screen}-${n}.png`);
      await p.waitForFunction(() => window.__ready, null, { timeout: 60000 });
      fontOk.push(await p.evaluate(() => window.__fontOk));
      await p.screenshot({ path: `${OUT}/${loc}-shot-${n}.png` });
      await p.close();
    }
    p = await b.newPage({ viewport: { width: 1024, height: 500 } });
    await p.goto(`${base}feature.html?locale=${loc}&globe=/.store-raw/globe.png`);
    await p.waitForFunction(() => window.__ready, null, { timeout: 60000 });
    const fgOk = await p.evaluate(() => window.__fontOk);
    await p.screenshot({ path: `${OUT}/${loc}-feature.png` });
    await p.close();
    report.push(`${loc.padEnd(7)} shots font ${fontOk.join(',')} / feature font ${fgOk}`);
    console.log(report[report.length - 1]);
  }
  await b.close();
})();
