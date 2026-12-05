/*
 * ブラウザで実際に動かして確かめるテスト。
 *
 *   npm i -D playwright && npm run test:ui
 *
 * 画面まわりの不具合は node のテストでは捕まらない。ここでは本物の
 * ブラウザを立ち上げ、指の操作をそのまま再現して確かめる。
 *
 * ★ アプリを作ったら「ここにアプリごとの確認を足す」に書き足すこと。
 *   直した不具合には、かならず見張り役をここに置く。
 */
const { spawn } = require('node:child_process');
const path = require('node:path');
const http = require('node:http');
const fs = require('node:fs');

const PORT = Number(process.env.PORT || 8123);
const URL = `http://localhost:${PORT}/`;
const ROOT = __dirname;
const CHROMIUM = process.env.CHROMIUM_PATH;   // 手元の Chromium を使いたいとき

let passed = 0;
let failed = 0;

function ok(condition, message) {
  if (condition) {
    passed++;
    console.log('  \x1b[32m✓\x1b[0m ' + message);
  } else {
    failed++;
    console.log('  \x1b[31m✗ FAIL\x1b[0m ' + message);
  }
}

function skip(message) {
  console.log('  \x1b[90m- とばした: ' + message + '\x1b[0m');
}

function section(name) {
  console.log('\n' + name);
}

function waitForServer() {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const tick = () => {
      http.get(URL, (res) => { res.resume(); resolve(); })
        .on('error', () => {
          if (Date.now() - started > 10000) reject(new Error('サーバーが起動しない'));
          else setTimeout(tick, 100);
        });
    };
    tick();
  });
}

/**
 * 何かした直後に、その要素が本来の場所からどれだけずれるかを
 * 1 フレームずつ測る。「置いた瞬間に一瞬とぶ」たぐいの不具合はこれで見つかる。
 *
 * @returns {Promise<number>} 最大のずれ (px)
 */
function measureJump(page, selector, act) {
  return page.evaluate(async ({ sel, code }) => {
    const before = document.querySelector(sel).getBoundingClientRect();
    // eslint-disable-next-line no-new-func
    new Function(code)();
    let worst = 0;
    for (let i = 0; i < 12; i++) {
      await new Promise((r) => requestAnimationFrame(r));
      const el = document.querySelector(sel);
      if (!el) { worst = Infinity; break; }
      const now = el.getBoundingClientRect();
      worst = Math.max(worst, Math.abs(now.left - before.left), Math.abs(now.top - before.top));
    }
    return Math.round(worst);
  }, { sel: selector, code: act });
}

async function run() {
  let chromium;
  let devices;
  try {
    ({ chromium, devices } = require('playwright'));
  } catch (e) {
    console.error('playwright が必要です:  npm i -D playwright');
    process.exit(1);
  }

  const server = spawn(process.execPath, [path.join(ROOT, 'serve.js'), String(PORT)], {
    stdio: 'ignore'
  });
  await waitForServer();

  const browser = await chromium.launch(CHROMIUM ? { executablePath: CHROMIUM } : {});
  const errors = [];

  try {
    // ------------------------------------------------ スマホで開く
    section('スマホで開く');
    const context = await browser.newContext({ ...devices['iPhone 13'] });
    const phone = await context.newPage();
    phone.on('pageerror', (e) => errors.push('スマホ: ' + e.message));
    phone.on('console', (m) => { if (m.type() === 'error') errors.push('スマホ: ' + m.text()); });
    await phone.goto(URL, { waitUntil: 'load' });
    ok(true, 'ページが開く');

    const fit = await phone.evaluate(() => ({
      wide: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      title: document.title.trim(),
      painted: document.body.innerText.trim().length + document.querySelectorAll('canvas, svg, img').length
    }));
    ok(fit.wide <= 1, 'スマホ幅で横スクロールが出ない');
    ok(fit.title.length > 0, `ページの名前 (title) がある (${fit.title})`);
    ok(fit.painted > 0, '画面に何か出ている (真っ白ではない)');

    // ホーム画面から開いたとき、時計や電池の帯の下まで描く指定がそろっている
    // (無いと、画面のいちばん上が theme-color の板になる。帯そのものは実機でしか見られない)
    const bar = await phone.evaluate(() => {
      const meta = (n) => (document.querySelector(`meta[name="${n}"]`) || {}).content || '';
      return {
        capable: meta('apple-mobile-web-app-capable'),
        style: meta('apple-mobile-web-app-status-bar-style'),
        cover: /viewport-fit=cover/.test(meta('viewport')),
        theme: meta('theme-color')
      };
    });
    ok(bar.capable === 'yes' && bar.style === 'black-translucent' && bar.cover,
      `ホーム画面から開くと帯の下まで描く指定がある (${JSON.stringify(bar)})`);
    ok(/^#[0-9a-f]{6}$/i.test(bar.theme), `帯の色 (theme-color) が決めてある (${bar.theme})`);

    // ------------------------------------------------ ここにアプリごとの確認を足す
    section('アプリの操作 (ちいさなゆうしゃ)');
    {
      // iPhone 16 Plus の大きさ。乱数は決め打ち (0.5) にして、歩いてもモンスターが出ないようにする
      const yctx = await browser.newContext({ viewport: { width: 430, height: 932 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
      await yctx.addInitScript(() => { Math.random = () => 0.5; });
      const yp = await yctx.newPage();
      yp.on('pageerror', (e) => errors.push('ゆうしゃ: ' + e.message));
      await yp.goto(URL, { waitUntil: 'load' });
      const A = () => yp.locator('#bA').tap({ force: true });
      const Y = () => yp.evaluate(() => ({ state: window.__app.state(), busy: window.__app.busy(), menu: window.__app.menuOpen() ? window.__app.menu() : null, x: window.__app.P() && window.__app.P().x, y: window.__app.P() && window.__app.P().y }));
      await yp.waitForFunction(() => window.__app && window.__app.menuOpen(), null, { timeout: 5000 }).catch(() => {});
      const t0 = await Y();
      ok(t0.state === 'title' && t0.menu && t0.menu[0] === 'はじめから', `はじめはタイトルで「はじめから」をえらべる (${JSON.stringify(t0.menu)})`);
      // A で「はじめから」→ おはなしを A で送って、草原に出る
      await A();
      for (let i = 0; i < 12; i++) { const y = await Y(); if (y.state === 'field' && !y.busy) break; await yp.waitForTimeout(400); await A(); }
      const f0 = await Y();
      ok(f0.state === 'field' && !f0.busy, `A でおはなしを送ると、草原を歩ける (${f0.state})`);
      // 十字キーの右を押しつづけると、右へ歩く
      const joy = await yp.locator('#joy').boundingBox();
      await yp.touchscreen.tap(joy.x + joy.width * 0.85, joy.y + joy.height / 2); // 1 マス
      const pr = await yp.evaluate(() => {
        const j = document.getElementById('joy').getBoundingClientRect(), x = j.right - j.width * 0.12, y = j.top + j.height / 2;
        const ev = (t) => document.getElementById('joy').dispatchEvent(new PointerEvent(t, { pointerId: 7, clientX: x, clientY: y, bubbles: true }));
        ev('pointerdown'); return new Promise((r) => setTimeout(() => { ev('pointerup'); r(); }, 700));
      });
      const f1 = await Y();
      ok(f1.x > f0.x && f1.y === f0.y, `十字キーの右を押すと、ゆうしゃが右へ歩く (x ${f0.x} → ${f1.x})`);
      // B でメニュー (つよさ・じゅもん…)、もう一度 B でとじる
      await yp.locator('#bB').tap({ force: true });
      await yp.waitForTimeout(200);
      const m = await Y();
      await yp.locator('#bB').tap({ force: true });
      ok(m.menu && m.menu.includes('つよさ') && m.menu.includes('もくひょう'), `B でメニューが開く (${JSON.stringify(m.menu)})`);
      // 開き直すと「つづきから」で、歩いた所から続く
      await yp.waitForTimeout(300);
      await yp.reload({ waitUntil: 'load' });
      await yp.waitForFunction(() => window.__app && window.__app.menuOpen(), null, { timeout: 5000 }).catch(() => {});
      const r0 = await Y();
      await A(); await yp.waitForTimeout(300);
      const r1 = await Y();
      ok(r0.menu && r0.menu[0] === 'つづきから' && r1.state === 'field' && r1.x === f1.x, `開き直すと「つづきから」で、歩いた所から続く (x ${r1.x})`);
      // 色ちがい: ふつうと ちがう色で描かれる (ほむぎつねの オレンジの画素を数える)。乱数 0.5 は 0.6 より小さいので なかまに なる
      const countOrange = () => yp.evaluate(() => { const cv = document.getElementById('cv'), x = cv.getContext('2d'), w = cv.width, h = cv.height;
        const d = x.getImageData(Math.round(w * .2), Math.round(h * .2), Math.round(w * .6), Math.round(h * .45)).data; let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] > 230 && d[i + 1] > 140 && d[i + 1] < 180 && d[i + 2] < 110) n++; return n; });
      const fight = async (id, z, sh) => { await yp.evaluate(([id, z, sh]) => { if (sh) window.__app.shiny(); window.__app.battle(id, z); }, [id, z, sh]); await yp.waitForTimeout(1200); };
      const finish = async () => { for (let i = 0; i < 80; i++) { const y = await Y(); if (y.state === 'field' && !y.busy) break; await A(); await yp.waitForTimeout(250); } };
      await fight('homu', 2, false); const nOr = await countOrange(); const say0 = await yp.locator('#mt').textContent();
      await yp.evaluate(() => { window.__app.P().hp = 999; window.__app.P().str = 99; }); await finish();
      await fight('homu', 2, true); const sOr = await countOrange(); const say1 = await yp.locator('#mt').textContent();
      ok(nOr > 300 && sOr < nOr / 10, `色ちがいは ちがう色で描かれる (オレンジの画素 ふつう ${nOr} → 色ちがい ${sOr})`);
      ok(!/いろの ちがう/.test(say0) && /いろの ちがう/.test(say1), `色ちがいだけ「いろの ちがう」と出る (${say1.replace(/\n/g, ' ')})`);
      await finish();
      const sp = await yp.evaluate(() => { const P = window.__app.P(), p = [...P.pals, ...P.box].find(q => q.id === 'homu'); return p && { sh: p.sh, atk: p.atk, dex: window.__app.dex().homu }; });
      ok(sp && sp.sh === 1 && sp.dex.shj === 1 && sp.dex.shs === 1 && sp.dex.s >= 2 && sp.dex.k >= 2, `色ちがいを なかまに すると ずかんに のる (${JSON.stringify(sp)})`);
      // ずかん: メニューの「ずかん」で開き、十字キーで えらび、B で もどる
      await yp.locator('#bB').tap({ force: true }); await yp.waitForTimeout(200);
      const mi = await yp.evaluate(() => window.__app.menu().indexOf('ずかん'));
      await yp.locator('#menu button').nth(mi).tap({ force: true }); await yp.waitForTimeout(300);
      const d0 = await yp.evaluate(() => [window.__app.state(), window.__app.dexSel()]);
      await yp.touchscreen.tap(joy.x + joy.width * 0.85, joy.y + joy.height / 2); await yp.waitForTimeout(200);
      const d1 = await yp.evaluate(() => window.__app.dexSel());
      await yp.locator('#bB').tap({ force: true }); await yp.waitForTimeout(300);
      const d2 = await yp.evaluate(() => [window.__app.state(), window.__app.menuOpen()]);
      await yp.locator('#bB').tap({ force: true }); await yp.waitForTimeout(300);
      ok(d0[0] === 'dex' && d0[1] === 0 && d1 === 1 && d2[0] === 'field' && d2[1], `ずかんを開いて えらび、B で メニューに もどる (${JSON.stringify([d0, d1, d2])})`);
      // 前の版の記録 (ずかんが無い) で開いても、なかまと たおした ボスが ずかんに うまる
      await yp.evaluate(() => { const s = JSON.parse(localStorage.getItem('chiisana-yuusha-v1')); delete s.dex; delete s.dexRew; s.box = [{ id: 'chupi', lv: 2, exp: 0, hp: 9, mhp: 9, atk: 9, def: 3, agi: 9 }]; s.mb = { moriguma: true }; localStorage.setItem('chiisana-yuusha-v1', JSON.stringify(s)); });
      await yp.reload({ waitUntil: 'load' });
      await yp.waitForFunction(() => window.__app && window.__app.menuOpen(), null, { timeout: 5000 }).catch(() => {});
      await A(); await yp.waitForTimeout(300);
      const old = await yp.evaluate(() => window.__app.dex());
      ok(old.chupi && old.chupi.j === 1 && old.moriguma && old.moriguma.k === 1, `前の版の記録でも ずかんが うまる (${JSON.stringify(old)})`);
      // たからばこ: どれも 歩ける所にあり、まちから たどりつける (中ボスは たおした として)。まち・しろ・中ボスの 上には 置かない
      const reach = await yp.evaluate(() => { const a = window.__app, sp = a.spots(), seen = new Set([sp.town.x + ',' + sp.town.y]), q = [[sp.town.x, sp.town.y]];
        while (q.length) { const [x, y] = q.shift(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, k = nx + ',' + ny; if (!seen.has(k) && !'^~'.includes(a.tile(nx, ny))) { seen.add(k); q.push([nx, ny]); } } }
        const special = [...Object.values(sp.towns), sp.castle, ...sp.guards].map(s => s.x + ',' + s.y), ids = new Set();
        return a.chests().filter(b => !seen.has(b.x + ',' + b.y) || special.includes(b.x + ',' + b.y) || ids.size === ids.add(b.id).size).map(b => b.id).concat(a.chests().length < 10 ? ['少ない'] : []); });
      ok(reach.length === 0, `たからばこは どれも たどりつける場所にある (だめ: ${JSON.stringify(reach)})`);
      // 歩いて あける。ほしのかけらは まおうを たおすまで 出ない
      const walkTo = async (x, y, dir) => { await yp.evaluate(([x, y]) => { const P = window.__app.P(); P.x = x; P.y = y; }, [x, y]); await yp.waitForTimeout(100);
        await yp.keyboard.down(dir); await yp.waitForTimeout(120); await yp.keyboard.up(dir); await yp.waitForTimeout(600); await finish(); };
      const herb0 = await yp.evaluate(() => window.__app.P().herb);
      await walkTo(3, 2, 'ArrowDown'); // c1 (3,3) やくそう 3
      const herb1 = await yp.evaluate(() => [window.__app.P().herb, window.__app.P().chest.c1]);
      await walkTo(2, 12, 'ArrowDown'); // k1 (2,13) は まだ 出ない
      const k0 = await yp.evaluate(() => window.__app.kakera());
      await yp.evaluate(() => { const P = window.__app.P(); P.boss = true; });
      await walkTo(2, 12, 'ArrowUp'); await walkTo(2, 12, 'ArrowDown'); // こんどは あく
      const k1 = await yp.evaluate(() => [window.__app.kakera(), window.__app.goal()]);
      ok(herb1[0] === Math.min(20, herb0 + 3) && herb1[1] === 1 && k0 === 0 && k1[0] === 1 && /1／5/.test(k1[1]),
        `たからばこを 歩いて あけられ、ほしのかけらは まおうの あとで 出る (やくそう ${herb0}→${herb1[0]}・かけら ${k0}→${k1[0]})`);
      // しろの とびら: かけらが 足りないと 戦わない。5 つで メテオラ。たおすと「ほしの ゆうしゃ」
      await yp.evaluate(() => { window.__app.gate(); }); await yp.waitForTimeout(400); await finish();
      const g0 = await yp.evaluate(() => window.__app.state());
      await yp.evaluate(() => { const P = window.__app.P(); window.__app.chests().filter(b => b.k === 'star').forEach(b => P.chest[b.id] = 1); P.hp = P.mhp = 9999; P.str = 999; });
      await yp.evaluate(() => { window.__app.gate(); }); await yp.waitForTimeout(300);
      for (let i = 0; i < 6; i++) { const y = await Y(); if (y.state === 'battle') break; await A(); await yp.waitForTimeout(300); }
      const g1 = await yp.evaluate(() => [window.__app.state(), window.__app.enemy() && window.__app.enemy().id]);
      await finish();
      const g2 = await yp.evaluate(() => [window.__app.P().star, (window.__app.dex().meteora || {}).k]);
      ok(g0 === 'field' && g1[0] === 'battle' && g1[1] === 'meteora' && g2[0] === true && g2[1] === 1,
        `かけら 5 つで しろの おくの メテオラと 戦え、たおすと ほしの ゆうしゃ (${JSON.stringify([g0, g1, g2])})`);
      // 広げた せかい: 中ボスを たおす じゅんに まちへ 行ける (はしの前は はじまりだけ・はしの あとで みなと・やまみちの あとで やまのさと)
      const gate = await yp.evaluate(() => { const a = window.__app, sp = a.spots(), key = (q) => q.x + ',' + q.y;
        const reach = (walls) => { const seen = new Set([key(sp.town)]), q = [[sp.town.x, sp.town.y]];
          while (q.length) { const [x, y] = q.shift(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, k = nx + ',' + ny; if (!seen.has(k) && !walls.includes(k) && !'^~'.includes(a.tile(nx, ny))) { seen.add(k); q.push([nx, ny]); } } }
          return ['M', 'Y'].map(t => seen.has(key(sp.towns[t]))).concat(seen.has(key(sp.castle))); };
        const g = sp.guards.map(key);
        return [reach(g), reach([g[1]]), reach([]), a.region(20, 20), a.region(32, 8), a.region(4, 4)]; });
      ok(JSON.stringify(gate.slice(0, 3)) === JSON.stringify([[false, false, false], [true, false, false], [true, true, true]]) && gate[3] === 'beach' && gate[4] === 'snow' && gate[5] === 1,
        `はしと やまみちを こえる じゅんに みなとまち・やまのさと・しろへ 行ける。はまと ゆきやまは べつの モンスター (${JSON.stringify(gate)})`);
      // みなとまち: 入ると つぎに たおれた時の もどり先。ぶきやは 3 だんめまで (はじまりの まちは 2 だんめまで)。うらないしが いる
      const shop = async (tx, ty, dir) => {
        await yp.evaluate(([x, y]) => { const P = window.__app.P(); P.x = x; P.y = y; P.gold = 5000; }, [tx, ty]); await yp.waitForTimeout(100);
        await yp.keyboard.down(dir); await yp.waitForTimeout(120); await yp.keyboard.up(dir);
        for (let i = 0; i < 8; i++) { if (await yp.evaluate(() => window.__app.menuOpen())) break; await yp.waitForTimeout(300); await A(); }
        await yp.waitForTimeout(300); const top = await yp.evaluate(() => window.__app.menu());
        await yp.locator('#menu button').nth(2).tap({ force: true }); await yp.waitForTimeout(400);
        const w = await yp.evaluate(() => window.__app.menu());
        await yp.locator('#menu button').last().tap({ force: true }); await yp.waitForTimeout(300);
        await yp.locator('#menu button').last().tap({ force: true }); await yp.waitForTimeout(300); await finish();
        return { top, w: w.length - 1, home: await yp.evaluate(() => window.__app.P().home) }; };
      const sp2 = await yp.evaluate(() => window.__app.spots().towns);
      const tT = await shop(sp2.T.x + 1, sp2.T.y, 'ArrowLeft'), tM = await shop(sp2.M.x + 1, sp2.M.y, 'ArrowLeft'), tY = await shop(sp2.Y.x + 1, sp2.Y.y, 'ArrowLeft');
      ok(tT.w === 2 && tM.w === 3 && tY.w === 4 && tM.top.includes('うらないし') && tY.top.includes('しゅぎょうば') && tY.home === 'Y',
        `まちごとに ぶきやの しなが ちがう (はじまり ${tT.w}・みなと ${tM.w}・やまのさと ${tY.w})。うらないし・しゅぎょうば・もどり先 ${tY.home}`);
      // ずかんは 16 ひき。12 ひきめの つぎは 2 ページめ
      await yp.locator('#bB').tap({ force: true }); await yp.waitForTimeout(200);
      await yp.locator('#menu button').nth(await yp.evaluate(() => window.__app.menu().indexOf('ずかん'))).tap({ force: true }); await yp.waitForTimeout(300);
      for (let i = 0; i < 3; i++) { await yp.keyboard.press('ArrowDown'); await yp.waitForTimeout(80); }
      const pg2 = await yp.evaluate(() => [window.__app.dexSel(), window.__app.state()]);
      await yp.locator('#bB').tap({ force: true }); await yp.waitForTimeout(200); await yp.locator('#bB').tap({ force: true }); await yp.waitForTimeout(300);
      ok(pg2[0] === 12 && pg2[1] === 'dex', `ずかんの 2 ページめへ うつれる (えらんでいる ${pg2[0]})`);
      // 実機の安全域 (上 59・下 34) を入れても、画面とボタンが収まり、ボタンは押しやすい大きさ
      const fit2 = await yp.evaluate(() => {
        const app = document.getElementById('app'), pad = document.getElementById('pad');
        app.style.paddingTop = '59px'; pad.style.paddingBottom = (18 + 34) + 'px';
        const r = (q) => document.querySelector(q).getBoundingClientRect();
        const o = { top: Math.round(r('#screen').top), scr: Math.round(r('#screen').width), bot: Math.round(Math.max(r('#bA').bottom, r('#bB').bottom, r('#joy').bottom)), btn: Math.round(r('#bA').width) };
        app.style.paddingTop = ''; pad.style.paddingBottom = ''; return o;
      });
      ok(fit2.top >= 59 && fit2.bot <= 932 - 34 && fit2.btn >= 44, `安全域を入れても収まる (画面 ${fit2.scr}pt 角・上 ${fit2.top}・ボタンの下 ${fit2.bot})。A は ${fit2.btn}pt`);
      // 十字キーは 4 方向とも出ている。広告ブロッカーが隠す名前 (ad・ads・banner など) を class / id に使わない
      // (下ボタンの class が "ad" で、実機の Safari で下だけ消えた)
      const keys = await yp.evaluate(() => {
        const bad = /^(ad|ads|adv|advert|advertisement|ad-.*|ads-.*|banner|sponsor|promo|popup)$/i, hit = [];
        document.querySelectorAll('*').forEach((e) => { [...e.classList, e.id].forEach((n) => { if (n && bad.test(n)) hit.push(n); }); });
        const vis = [...document.querySelectorAll('#joy b')].slice(0, 4).map((b) => { const r = b.getBoundingClientRect(); return r.width > 20 && r.height > 20 && getComputedStyle(b).display !== 'none'; });
        return { hit, vis };
      });
      ok(keys.hit.length === 0, `広告と見なされる名前を使っていない (${JSON.stringify(keys.hit)})`);
      ok(keys.vis.length === 4 && keys.vis.every(Boolean), `十字キーの上・右・下・左が出ている (${JSON.stringify(keys.vis)})`);
      await yctx.close();
    }

    // ------------------------------------------------ 明るい画面・暗い画面
    section('明るい画面と暗い画面');
    for (const scheme of ['light', 'dark']) {
      const themed = await browser.newContext({ ...devices['iPhone 13'], colorScheme: scheme });
      const page = await themed.newPage();
      page.on('pageerror', (e) => errors.push(scheme + ': ' + e.message));
      await page.goto(URL, { waitUntil: 'load' });
      const colors = await page.evaluate(() => ({
        bg: getComputedStyle(document.body).backgroundColor,
        fg: getComputedStyle(document.body).color
      }));
      ok(colors.bg !== colors.fg, `${scheme}: 文字と背景の色が違う (${colors.bg} / ${colors.fg})`);
      await themed.close();
    }

    // ------------------------------------------------ アイコン (用意していれば)
    section('アイコン');
    const desk = await browser.newPage();
    await desk.goto(URL);
    const apple = await desk.evaluate(() =>
      document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href'));
    // 対象は iPhone のホーム画面から開く使い方なので、無ければとばさずに落とす
    // (とばしにしていたら、れんだメーターでアイコンが無いまま公開した。CLAUDE.md の落とし穴)
    ok(!!apple, 'ホーム画面用のアイコン (apple-touch-icon) の指定がある');
    if (apple) {
      // iOS は SVG のアイコンを使えない
      ok(apple.endsWith('.png'), `ホーム画面用アイコンが PNG (${apple})`);
      const res = await desk.request.get(URL + apple.replace('./', ''));
      ok(res.ok(), `${apple} が配信される`);
    }

    // ------------------------------------------------ 更新とオフライン (sw.js があれば)
    section('更新とオフライン');
    if (!fs.existsSync(path.join(ROOT, 'sw.js'))) {
      skip('サービスワーカーはまだ無い (オフライン対応するときに用意する)');
    } else {
      const swCtx = await browser.newContext();
      const swPage = await swCtx.newPage();
      await swPage.goto(URL, { waitUntil: 'load' });
      ok(await swPage.evaluate(() => navigator.serviceWorker.ready.then((r) => !!r.active).catch(() => false)),
        'サービスワーカーが動く');
      await swPage.waitForTimeout(800);

      // 直したものが 1 回のリロードで出るか (キャッシュ優先だと古い画面が出る)
      const indexPath = path.join(ROOT, 'index.html');
      const original = fs.readFileSync(indexPath, 'utf8');
      // 画面を JS で描くアプリもあるので、<h1> ではなく <title> を書き換えて見る
      const marker = original.match(/<title[^>]*>([^<]*)<\/title>/);
      fs.writeFileSync(indexPath, original.replace(marker[0], '<title>こうしんかくにん</title>'));
      await swPage.reload();
      await swPage.waitForTimeout(400);
      const title = await swPage.title();
      fs.writeFileSync(indexPath, original);
      ok(title.trim() === 'こうしんかくにん', `直したものが 1 回のリロードで出る (${title.trim()})`);

      await swPage.reload();
      await swPage.waitForTimeout(500);
      await swCtx.setOffline(true);
      await swPage.reload().catch(() => {});
      await swPage.waitForTimeout(400);
      // 画面が絵だけで字が無いアプリもあるので、字の量ではなくページの名前で見る (はんにんダンスで踏んだ)
      ok(await swPage.evaluate(() => document.title.length > 0 && document.body.children.length > 0).catch(() => false),
        'ネットにつながらなくても開ける');
      await swCtx.setOffline(false);
    }

    section('エラー');
    ok(errors.length === 0, errors.length ? '画面のエラー: ' + errors.join(' / ') : 'JS エラーなし');
  } finally {
    await browser.close();
    server.kill();
  }

  console.log(`\n${passed} 件合格 / ${failed} 件失敗`);
  process.exit(failed ? 1 : 0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
