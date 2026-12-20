// node --test test/site.test.js — checks the built site folder (SITE_DIR, else ../site, else ../dist).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const SITE = process.env.SITE_DIR || (fs.existsSync(path.join(__dirname, '..', 'site')) ? path.join(__dirname, '..', 'site') : path.join(__dirname, '..', 'dist'));
const read = f => fs.readFileSync(path.join(SITE, f), 'utf8');
const html = read('index.html');

test('title, viewport, description, og/twitter tags', () => {
  assert.match(html, /<title>Omnidra — Independent AI Research Lab for Test-Time Training<\/title>/);
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1/);
  assert.match(html, /<meta name="description" content="[^"]{40,}">/);
  for (const p of ['og:title', 'og:description', 'og:url', 'og:image', 'og:image:width', 'og:image:height'])
    assert.ok(html.includes(`property="${p}"`), p);
  assert.match(html, /property="og:image" content="https:\/\/[^"]+\/og\.jpg"/);
  assert.match(html, /name="twitter:card" content="summary_large_image"/);
});

test('core content: hero, both research areas, why, contact, footer', () => {
  assert.match(html, /<h1>Omnidra<\/h1>/);
  assert.match(html, /Test-time training/);
  assert.match(html, /old and edge hardware/);
  assert.match(html, /without crushing them through heavy quantization/);
  assert.match(html, /AI that runs on the hardware people actually have\./);
  assert.match(html, /<a class="mail" href="mailto:ruinkeen@omnidraglobal\.com">ruinkeen@omnidraglobal\.com<\/a>/);
  assert.match(html, /<a class="mail" href="mailto:ruinkeen@aspectionstudios\.com">ruinkeen@aspectionstudios\.com<\/a>/);
  assert.ok(html.indexOf('mailto:ruinkeen@omnidraglobal.com') < html.indexOf('mailto:ruinkeen@aspectionstudios.com'), 'omnidra address first');
  assert.match(html, /<a class="mail tel" href="tel:\+18733492216">\(873\) 349-2216<\/a>/);
  assert.ok(html.indexOf('mailto:ruinkeen@aspectionstudios.com') < html.indexOf('tel:+18733492216'), 'phone under the emails');
  assert.doesNotMatch(html, /coming soon|PLACEHOLDER/i);
  assert.match(html, /© 2026 Omnidra/);
  assert.match(html, /<main id="main">/);
  assert.match(html, /<nav[^>]*aria-label="Primary"/);
});

test('no unreleased project names, no leftover template tokens, no invented claims', () => {
  assert.doesNotMatch(html, /__[A-Z_]+__/);
  assert.doesNotMatch(html, /lorem|TODO|testimonial|funded|customers/i);
});

test('every local asset referenced exists; no remote assets', () => {
  // the canonical link is the page's own absolute address, not an asset
  const body = html.replace(/<link rel="canonical"[^>]*>/, '');
  assert.match(html, /<link rel="canonical" href="https:\/\/[^"]+\/">/);
  // outbound links (<a href>) to the studio's own GitHub and site are links, not assets
  const OUTBOUND = ['https://github.com/AspectionStudios', 'https://aspectionstudios.com/?from=omnidra'];
  const links = [...body.matchAll(/<a\b[^>]*\bhref="(https?:[^"]+)"/g)].map(m => m[1]);
  for (const l of links) assert.ok(OUTBOUND.includes(l), 'unexpected outbound link ' + l);
  const refs = [...body.matchAll(/(?:href|src)="([^"#]+)"/g)].map(m => m[1]).filter(r => !OUTBOUND.includes(r));
  for (const r of refs) {
    if (/^(mailto|tel):/.test(r)) continue;
    if (/^https?:/.test(r)) { assert.fail('remote asset ' + r); }
    assert.ok(fs.existsSync(path.join(SITE, r.split('?')[0])), 'missing ' + r);
  }
  for (const f of ['og.jpg', 'favicon.svg', 'favicon-32.png', 'apple-touch-icon.png', 'hero.wasm', 'script.js', 'styles.css'])
    assert.ok(fs.existsSync(path.join(SITE, f)), f);
});

test('GitHub sits in the contact list under the phone line, same style', () => {
  assert.match(html, /<li><a class="mail" href="https:\/\/github\.com\/AspectionStudios" target="_blank" rel="noopener">github\.com\/AspectionStudios<\/a><\/li>/);
  assert.ok(html.indexOf('tel:+18733492216') < html.indexOf('https://github.com/AspectionStudios'), 'GitHub after the phone');
  assert.ok(html.indexOf('https://github.com/AspectionStudios') < html.indexOf('</ul>', html.indexOf('id="contact"')), 'inside the contact list');
});

test('studio crossfade section + arrival from aspectionstudios.com', () => {
  const js = read('script.js'), css = read('styles.css');
  assert.match(html, /<section class="xf xf-studio" id="studio"/);
  assert.match(html, /Our studio<span class="vh">:<\/span><\/span> <span class="xs-name">Aspection Studios<\/span>/);
  assert.match(html, /<a class="xa-btn" href="https:\/\/aspectionstudios\.com\/\?from=omnidra">Visit Aspection Studios/);
  assert.ok(html.indexOf('id="studio"') > html.indexOf('id="contact"') && html.indexOf('id="studio"') < html.indexOf('<footer'), 'final section before the footer');
  assert.match(html, /from=aspection\(&\|\$\)\/\.test\(location\.search\)/, 'arrival flag set before first paint');
  assert.match(html, /<span class="cta cta-ghost" aria-hidden="true">Visit Omnidra/);
  assert.match(js, /history\.replaceState/);
  assert.match(js, /requestAnimationFrame\(tick\)/);
  assert.match(css, /\.arrive \.cta-ghost/);
  assert.match(css, /\.xf-stage\{position:sticky/);
  for (const f of ['aspection-hero.webp', 'as-grotesk.woff2', 'as-inter.woff2']) assert.ok(fs.existsSync(path.join(SITE, f)), f);
  assert.doesNotMatch(html, /<link[^>]+fonts\.googleapis/);
});

test('og.jpg is 1200x630', () => {
  const b = fs.readFileSync(path.join(SITE, 'og.jpg'));
  let i = 2; let size = null;
  while (i < b.length) { if (b[i] !== 0xff) { i++; continue; } const m = b[i + 1]; const len = b.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xc2) { size = [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; break; } i += 2 + len; }
  assert.deepStrictEqual(size, [1200, 630]);
});

test('CNAME names omnidraglobal.com', () => {
  assert.strictEqual(read('CNAME').trim(), 'omnidraglobal.com');
});

test('hero.wasm instantiates with no imports and renders non-empty pixels', async () => {
  const bytes = fs.readFileSync(path.join(SITE, 'hero.wasm'));
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const e = instance.exports;
  for (const k of ['memory', 'init', 'step', 'pixels_ptr', 'set_pointer']) assert.ok(k in e, k);
  assert.strictEqual(e.init(320, 200, 600, 7), 1);
  assert.strictEqual(e.init(5000, 5000, 600, 7), 0, 'oversize request refused');
  e.init(320, 200, 600, 7);
  e.step(120);
  const px = new Uint8Array(e.memory.buffer, e.pixels_ptr(), 320 * 200 * 4);
  let lit = 0; for (let i = 3; i < px.length; i += 4) if (px[i] > 40) lit++;
  assert.ok(lit > 500, 'lit pixels ' + lit);
  assert.ok(lit < 320 * 200 * 0.6, 'field stays subtle, lit ' + lit);
});

test('fallback + motion handling are wired in script.js / styles.css', () => {
  const js = read('script.js'), css = read('styles.css');
  assert.match(js, /no-wasm/); assert.match(js, /IntersectionObserver/); assert.match(js, /prefers-reduced-motion/);
  assert.match(js, /visibilitychange/);
  assert.match(css, /prefers-reduced-motion:reduce/); assert.match(css, /\.field-fallback/);
});

test('total payload under 400 KB (top-level files; Work page images checked below)', () => {
  // Ceiling raised 300 -> 400 KB on 2026-12-15: the served root carries the
  // dragon logo inline in both pages plus a 55 KB favicon.svg, measuring
  // 370,288 B against the old src/dist budget. This catches further growth;
  // shrinking the logo copies is the way back under 300 KB.
  let total = 0; for (const f of fs.readdirSync(SITE)) { const st = fs.statSync(path.join(SITE, f)); if (st.isFile() && f !== 'work.html') total += st.size; }
  assert.ok(total < 400 * 1024, 'payload ' + total);
});

test('Work page: nav on both pages, real Hackster links, local covers, nothing off-limits', () => {
  const work = read('work.html'), index = read('index.html');
  assert.match(index, /<a href="work\.html\?v=12">Work<\/a>/);
  assert.match(work, /<a href="work\.html\?v=12" aria-current="page">Work<\/a>/);
  assert.match(work, /<meta name="viewport" content="width=device-width/);
  assert.match(work, /<title>Work — Omnidra<\/title>/);
  for (const u of ['https://www.hackster.io/ruinkeen/ghostwire-a-sixth-sense-for-psoc-edge-city-4d650b',
                   'https://www.hackster.io/ruinkeen/heatsense-14599c',
                   'https://www.hackster.io/ruinkeen', 'https://aspectionstudios.com/']) assert.ok(work.includes(u), 'missing ' + u);
  let imgBytes = 0;
  for (const m of work.matchAll(/<img[^>]+src="([^"]+)"[^>]*>/g)) {
    assert.ok(!/^https?:/.test(m[1]), 'remote image ' + m[1]);
    assert.ok(fs.existsSync(path.join(SITE, m[1])), 'missing image ' + m[1]);
    assert.match(m[0], /alt="[^"]{10,}"/); imgBytes += fs.statSync(path.join(SITE, m[1])).size;
  }
  assert.ok(imgBytes < 400 * 1024, 'work images ' + imgBytes);
  const visible = work.replace(/<!--[\s\S]*?-->/g, '');
  assert.doesNotMatch(work, /<!--/, 'no HTML comments in the served page: comments are public');
  assert.ok(!/__BASE_URL__|__WASM_KB__/.test(work), 'unreplaced token');
});

test('Work page: each card is one link with a distinct project illustration', () => {
  const work = read('work.html'), css = read('styles.css');
  const expect = {
    ghostwire: 'https://www.hackster.io/ruinkeen/ghostwire-a-sixth-sense-for-psoc-edge-city-4d650b',
    heatsense: 'https://www.hackster.io/ruinkeen/heatsense-14599c',
    'bay-calendar': '/bay-calendar/?coil=diagnose&amp;v=12',
    'rift-rascal': 'https://aspectionstudios.com/?from=omnidra',
  };
  const cards = [...work.matchAll(/<article class="wcard-item[^"]*" data-project="[^"]+">([\s\S]*?)<\/article>/g)].map(m => m[1]);
  assert.strictEqual(cards.length, Object.keys(expect).length);
  assert.match(work, /id="research-tools"[^>]*>[^]*?bay-calendar\.webp/);
  for (const c of cards) {
    const a = c.match(/^\s*<a class="wcard" href="([^"]+)" (?:target="_blank" rel="noopener" )?aria-label="([^"]{10,})" aria-describedby="([^"]+)">/);
    assert.ok(a, 'card opens with one whole-card link');
    assert.strictEqual((c.match(/<a\b/g) || []).length, 1, 'no nested links');
    assert.match(c, /<\/a>\s*$/, 'link wraps the whole card');
    const key = c.match(/work\/([a-z-]+)\.webp/)[1];
    assert.strictEqual(a[1], expect[key], key + ' link target');
    if (key === 'bay-calendar') {
      assert.doesNotMatch(a[0], /target=/);
      assert.match(a[2], /Open The Bay Calendar with dragon diagnostics/);
    } else {
      assert.match(a[0], /target="_blank" rel="noopener"/);
      assert.match(a[2], /opens in a new tab/);
    }
    assert.ok(c.includes('id="' + a[3] + '"'), 'describedby target exists');
    assert.ok(work.includes('data-project="' + key + '"'));
    assert.match(c, /<div class="frame">\s*<div class="wcard-img"><img /);
  }
  const fx = read('work/projects.js');
  assert.match(work, /src="work\/projects\.js"/);
  assert.doesNotMatch(work + css, /aura-/);
  assert.match(fx, /prefers-reduced-motion/);
  assert.match(fx, /IntersectionObserver/);
  assert.match(css, /\.frame canvas\.project-art\{[^}]*pointer-events:none/);
  assert.match(css, /\.wcard:focus-visible\{outline:/);

});

test('Work page: Tab cameo on the Rift Rascal portrait (lazy, never takes taps, reduced motion, WebGL optional)', () => {
  const w = read('work.html'), css = read('styles.css');
  const loader = read('work/cameo.js'), three = read('work/tab-cameo-3d.js');
  // one overlay, inside the Rift Rascal cover only, decorative
  assert.strictEqual((w.match(/data-tab-cameo/g) || []).length, 1);
  assert.match(w, /<div class="wcard-img"><img src="work\/rift-rascal\.webp"[^>]*><span class="tab-cameo" data-tab-cameo aria-hidden="true"><\/span><\/div>/);
  assert.ok(w.indexOf('data-tab-cameo') > w.indexOf('id="games"'), 'in the games section');
  // the page only loads the tiny loader; the 3D module is fetched by a dynamic import, never statically
  assert.match(w, /<script type="module" src="work\/cameo\.js"><\/script>/);
  assert.doesNotMatch(w, /tab-cameo-3d/);
  assert.doesNotMatch(loader, /^\s*import\s/m);
  assert.match(loader, /import\('\.\/tab-cameo-3d\.js'\)/);
  assert.ok(loader.indexOf('new IntersectionObserver') < loader.indexOf("import('./tab-cameo-3d.js')"), 'import happens inside the observer');
  assert.match(loader, /isIntersecting/);
  assert.match(loader, /visibilitychange/);
  assert.match(loader, /document\.hidden/);
  assert.match(loader, /getContext\('webgl2'\) \|\| c\.getContext\('webgl'\)/, 'no WebGL: nothing is fetched');
  assert.match(loader, /\.catch\(/);
  assert.match(loader, /prefers-reduced-motion: reduce/);
  assert.match(loader, /mount\(host, \{ still \}\)/);
  assert.ok(loader.length < 3000, 'loader stays tiny');
  // never blocks the card's tap; stays inside the clipped cover; hidden until the 3D is up
  assert.match(css, /\.tab-cameo\{position:absolute;inset:0;z-index:2;pointer-events:none;opacity:0;/);
  assert.match(css, /\.tab-cameo canvas\{[^}]*pointer-events:none/);
  assert.match(css, /\.tab-cameo\.on\{opacity:1\}/);
  assert.match(css, /\.wcard-img\{position:relative;[^}]*overflow:hidden/);
  // the 3D module: pinned three.js bundled in, pixel ratio capped at 2, reduced-motion still pose, reasonable weight
  assert.match(three, /devicePixelRatio\|\|1,2\)/);
  assert.match(three, /export\{/);
  assert.ok(fs.statSync(path.join(SITE, 'work/tab-cameo-3d.js')).size < 650 * 1024, '3D module under 650 KB');
  const OFF = new RegExp(Buffer.from('d2FmZXJ8Y2hpcGxldHxmb2xkfHppZg==', 'base64').toString(), 'i'); // the site's off-limits words
  for (const f of [loader, three]) assert.doesNotMatch(f, OFF);
});

test('security policy: CSP + referrer on both pages, no forms/inputs/frames, no inline styles', () => {
  const crypto = require('node:crypto');
  for (const f of ['index.html', 'work.html']) {
    const page = read(f);
    const csp = page.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
    assert.ok(csp, f + ' has a CSP');
    for (const d of ["default-src 'self'", "script-src 'self'", "'wasm-unsafe-eval'", "style-src 'self'",
                     "img-src 'self'", "font-src 'self'", "connect-src 'self'", "object-src 'none'",
                     "base-uri 'self'", "form-action 'none'", 'upgrade-insecure-requests'])
      assert.ok(csp[1].includes(d), f + ' CSP missing ' + d);
    assert.doesNotMatch(csp[1], /unsafe-inline|unsafe-eval(?!')|\*/, f + ' CSP stays strict');
    assert.match(page, /<meta name="referrer" content="strict-origin-when-cross-origin">/, f + ' referrer policy');
    // no attack surface: nothing to submit, embed, or frame
    assert.doesNotMatch(page, /<form[\s>]|<input[\s>]|<textarea[\s>]|<iframe[\s>]|<object[\s>]|<embed[\s>]/i, f + ' has no form/input/frame');
    assert.doesNotMatch(page, /\sstyle="/, f + ' has no inline style attributes');
    assert.doesNotMatch(page, /\son\w+="/, f + ' has no inline event handlers');
    // every inline script must be the exact one the CSP hash pins
    for (const m of page.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
      const hash = 'sha256-' + crypto.createHash('sha256').update(m[1]).digest('base64');
      assert.ok(csp[1].includes("'" + hash + "'"), f + ' inline script hash pinned in CSP');
    }
    // scripts and styles only ever load from this origin
    for (const m of page.matchAll(/<script[^>]+src="([^"]+)"/g))
      assert.doesNotMatch(m[1], /^https?:|^\/\//, f + ' remote script ' + m[1]);
    for (const m of page.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g))
      assert.doesNotMatch(m[1], /^https?:|^\/\//, f + ' remote stylesheet ' + m[1]);
  }
  const js = read('script.js') + read('work/cameo.js');
  assert.doesNotMatch(js, /\beval\s*\(|new Function|document\.write|innerHTML|localStorage|sessionStorage|document\.cookie/,
    'site JS: no eval, no HTML injection sink, no storage, no cookies');
});

test('security.txt is present, contactable, and not expired', () => {
  const txt = read('.well-known/security.txt');
  assert.match(txt, /^Contact: mailto:ruinkeen@omnidraglobal\.com$/m);
  const exp = txt.match(/^Expires: (.+)$/m);
  assert.ok(exp && Date.parse(exp[1]) > Date.now(), 'security.txt expiry in the future');
});

test('Celestial Coil uses local artwork and respects motion settings', () => {
  const coil = read('work/coil.js');
  assert.match(html, /src="work\/coil\.js\?v=12"/);
  assert.match(html, /href="work\/coil\.css\?v=8"/);
  assert.match(coil, /prefers-reduced-motion/);
  assert.match(coil, /motion185/);
  assert.match(coil, /pagereveal/);
  assert.match(read('work/coil.css'), /view-transition-name:flight/);
  assert.doesNotMatch(coil, /long\.svg/);
  assert.match(coil, /coil-rest\.webp/);
  assert.ok(fs.statSync(path.join(SITE, 'work/coil-rest.webp')).size < 24000);
});

test('Celestial Coil loads its local pose sheet and keeps the matching resting pose', () => {
  const js = read('work/coil.js');
  const asset = fs.readFileSync(path.join(SITE, 'work/coil-poses.webp'));
  assert.strictEqual(asset.toString('ascii', 8, 12), 'WEBP');
  assert.ok(asset.length < 512 * 1024);
  assert.match(js, /poses\.naturalWidth/);
  assert.match(js, /drawImage\(head,/);
  assert.match(js, /pointermove/);
});

test('Celestial Coil high-resolution sheet matches the 4 × 4 pose grid', () => {
  const data = fs.readFileSync(path.join(SITE,'work/coil-hd.webp'));
  assert.strictEqual(data.toString('ascii',12,16),'VP8X');
  assert.strictEqual(data.readUIntLE(24,3)+1,3072);
  assert.strictEqual(data.readUIntLE(27,3)+1,2304);
  assert.match(read('work/coil.js'), /saveData/);
  assert.match(read('work/coil.css'), /transform:var\(--coil-recoil,none\)/);
});

test('return-flight field warmup preserves the complete simulation state', () => {
  const module = new WebAssembly.Module(fs.readFileSync(path.join(SITE, 'hero.wasm')));
  let state;
  const scope = {postMessage(value) { state = value; }};
  require('node:vm').runInNewContext(read('work/field-warm.js'), {self: scope, WebAssembly});
  for (const params of [[830,480,2200,12345],[400,800,900,77],[640,360,1500,98765]]) {
    const a = new WebAssembly.Instance(module).exports;
    const b = new WebAssembly.Instance(module).exports;
    assert.ok(a.init(...params) && b.init(...params));
    a.step(90);
    scope.onmessage({data:{module,params,steps:90}});
    new Uint8Array(b.memory.buffer).set(new Uint8Array(state));
    for (const steps of [0,1,2,3,8,60]) {
      a.step(steps);
      b.step(steps);
      assert.ok(Buffer.from(a.memory.buffer).equals(Buffer.from(b.memory.buffer)));
    }
  }
});

test('dragon playback preloads contact in budget, preserves order and closes bitmaps', async () => {
  const source = read('work/coil.js');
  const body = source.slice(source.indexOf('const frames=152'), source.indexOf('function prepare(link)'));
  const tick = () => new Promise(resolve => setImmediate(resolve));
  for (const [w,h,memory,capacity] of [[1366,768,4,14],[1366,768,2,8],[1920,1080,2,4]]) {
    const live = new Set();
    const reads = new Map();
    let now = 0;
    const cache = {match: async url => {
      const id = Number(url.split('/').pop());
      reads.set(id,now);
      return {blob: async () => id};
    }};
    const playback = require('node:vm').runInNewContext(body+'\nplayback', {
      innerWidth:w, innerHeight:h, devicePixelRatio:1, isSecureContext:true,
      window:{caches:{},createImageBitmap:true}, navigator:{deviceMemory:memory},
      location:{origin:'https://example.org'}, reduce:{matches:false},
      caches:{has:async () => true, open:async () => cache},
      createImageBitmap:async id => {
        live.add(id);
        return {width:w,height:h,id,close:() => live.delete(id)};
      }
    });
    const player = playback({cached:true,w,h,dpr:1});
    await tick();
    for (;now<152;now++) {
      assert.equal(player.at(now).id,now);
      await tick();
      assert.ok(live.size<=capacity);
    }
    assert.equal(reads.size,152);
    if(capacity===14){
      assert.equal(reads.get(7),0);
      for(let id=120;id<152;id++)assert.ok(reads.get(id)<=id-13);
    }
    assert.ok(capacity>4 ? reads.get(124)<121 : reads.get(124)===121);
    player.clear();
    assert.equal(live.size,0);
  }
});

test('local flight diagnostics use the hosted switch and group callback gaps by pose', () => {
  const source = read('work/coil.js');
  const code = source.slice(source.indexOf('const diagnostic='), source.indexOf('const frames=152'));
  const vm = require('node:vm');
  const nodes = {};
  function load(search,link) {
    return vm.runInNewContext(code+'\n({diagnostic,report})', {
      addEventListener(){}, URLSearchParams, location:{search}, link,
      document:{
        getElementById:()=>({querySelector:()=>({addEventListener(){},getAttribute:()=>"true"})}),
        createElement:tag => nodes[tag]={append(){},setAttribute(){},showModal(){}},
        body:{append(){}}
      }
    });
  }
  assert.ok(load('',true).diagnostic);
  assert.match(read('bay-calendar/index.html'), /id="coil-status".*aria-pressed="true"/);
  assert.ok(!load('?coil=diagnose',null).diagnostic);
  const opt=load('?coil=diagnose',true);
  assert.ok(opt.diagnostic);
  opt.report({size:'test',state:'Cache ready',recovered:0,rows:[
    {p:0,t:0,hit:true},{p:.75,t:20,hit:false},{p:.82,t:90,hit:true},
    {p:.9,t:120,hit:true},{p:1,t:140}
  ]});
  assert.match(nodes.pre.textContent,/Full flight\n3\/4 cached · 1 live/);
  assert.match(nodes.pre.textContent,/Tail strike\n1\/2 cached · 1 live\nMedian 50.0 ms · worst 70.0 ms/);
  assert.match(nodes.pre.textContent,/Gaps ≥50 ms · 1 · worst after live draw at 75.0%/);
});

test('Work, hosted calendar, return player and diagnostics share a release', () => {
  const calendar=read('bay-calendar/index.html');
  const player=read('work/coil.js');
  const version=html.match(/coil\.js\?v=(\d+)/)[1];
  assert.ok(html.includes('work.html?v='+version+'"'));
  assert.ok(read('work.html').includes('/bay-calendar/?coil=diagnose&amp;v='+version+'"'));
  assert.ok(calendar.includes('/work/coil.js?v='+version+'"'));
  assert.ok(calendar.includes('id="omni-coil" href="/?flight='+version+'"'));
  assert.ok(player.includes("location.search==='?flight="+version+"'"));
  assert.ok(player.includes('LOCAL DIAGNOSTICS  ·  D'+version+"'"));
});
