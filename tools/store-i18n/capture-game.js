const { chromium } = require('playwright');
const OUT = process.argv[2];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const o = { noWaitAfter: true, timeout: 60000 };
  async function open(lang) {
    const p = await b.newPage({ viewport: { width: 420, height: 747 }, deviceScaleFactor: 2, locale: lang });
    p.on('pageerror', e => console.log('ERR', e.message));
    await p.addInitScript((l) => {
      try { localStorage.setItem('kunisagashi.lang', l); } catch (e) {}
      navigator.share = async () => {}; // アプリと同じく「シェア」ボタンにする
    }, lang);
    await p.goto('http://localhost:8123/');
    await p.waitForFunction(() => !document.getElementById('start-btn').disabled, null, { timeout: 120000 });
    // アプリにはないもの (サウンドボタンの重なり、Web 版だけの Google Play へのリンク) は隠す
    await p.addStyleTag({ content: '#sound-btn, #store-link, .tm { display: none !important; }' });
    await p.waitForTimeout(800);
    return p;
  }
  async function startWith(p, diff, en) {
    await p.click(`#difficulty [data-value=${diff}]`, o);
    await p.click('#start-btn', o);
    await p.waitForTimeout(1500);
    await p.evaluate((en) => {
      const g = window.__game; const f = g.features.find((x) => x.properties.en === en);
      g.state.questions[0] = f.properties; g.state.index = 0; g.nextQuestion();
    }, en);
  }
  const prop = (en) => `window.__game.features.find((x) => x.properties.en === '${en}')`;
  // ゲームの言語コード (captions.json の screen)。引数で一部だけにもできる (例: ja,en)
  const ALL = [...new Set(Object.entries(require('./captions.json')).filter(([k]) => !k.startsWith('_')).map(([, v]) => v.screen))];
  for (const lang of (process.argv[3] ? process.argv[3].split(',') : ALL)) {
    let p = await open(lang);
    await p.evaluate(() => window.__game.globe.pointOfView({ lat: 30, lng: 120, altitude: 2.4 }));
    await p.waitForTimeout(1200);
    await p.screenshot({ path: `${OUT}/${lang}-1.png` });
    await startWith(p, 'easy', 'Brazil');
    await p.waitForTimeout(900);
    await p.evaluate(() => { const g = window.__game; g.globe.pointOfView({ lat: -12, lng: -58, altitude: 1.55 }); });
    await p.waitForTimeout(1500);
    await p.evaluate(() => { window.__game.state.startedAt = performance.now() - 3400; });
    await p.waitForTimeout(50);
    await p.screenshot({ path: `${OUT}/${lang}-2.png` });
    // 撮影環境は描画が遅く、時間で消える表示 (メッセージ・赤い国) が撮る前に消えるので、長いタイマーを止める
    await p.evaluate(`(() => { window.__st = window.__st || window.setTimeout; window.setTimeout = (f, ms, ...a) => (ms >= 1000 ? 0 : window.__st(f, ms, ...a)); const f = ${prop('Brazil')}; window.__game.state.startedAt = performance.now() - 3400; window.__game.handleClick(f, { lat: -10, lng: -52 }); })()`);
    await p.waitForTimeout(3000);
    await p.screenshot({ path: `${OUT}/${lang}-3.png` });
    await p.close();
    p = await open(lang);
    await startWith(p, 'normal', 'Croatia');
    await p.waitForTimeout(900);
    await p.evaluate(() => { const g = window.__game; g.globe.pointOfView({ lat: 44, lng: 14, altitude: 0.75 }); g.useHint(); });
    await p.waitForTimeout(1500);
    await p.evaluate(`(() => { window.__st = window.__st || window.setTimeout; window.setTimeout = (f, ms, ...a) => (ms >= 1000 ? 0 : window.__st(f, ms, ...a)); window.__game.state.startedAt = performance.now() - 7800; const f = ${prop('Italy')}; window.__game.handleClick(f, { lat: 43.2, lng: 12.4 }); })()`);
    await p.waitForTimeout(3000);
    await p.screenshot({ path: `${OUT}/${lang}-4.png` });
    await p.close();
    p = await open(lang);
    await startWith(p, 'easy', 'Japan');
    await p.evaluate(() => {
      const g = window.__game;
      const names = ['Japan', 'Brazil', 'Egypt', 'France', 'India', 'Mexico', 'Australia', 'Kenya', 'Peru', 'Norway'];
      const times = [2.1, 3.4, 4.2, 2.8, 3.1, 5.6, 2.4, 8.9, 6.2, 4.4];
      g.state.results = names.map((n, i) => {
        const c = g.features.find((x) => x.properties.en === n).properties;
        const ok = i !== 7;
        return { country: c, correct: ok, time: times[i] * 1000, pts: ok ? Math.max(100, 1000 - Math.round(times[i] * 15)) : 0 };
      });
      g.state.score = g.state.results.reduce((s, r) => s + r.pts, 0);
      g.state.index = 9;
      g.showResult();
    });
    await p.waitForTimeout(1600);
    await p.screenshot({ path: `${OUT}/${lang}-5.png` });
    await p.close();
    console.log('done', lang);
  }
  await b.close();
})();
