// Robo 2.5B kukla: ChatGPT ile çizilen Robo görselinden katmanlar (baş, gövde, kollar)
// ve kodla çizilen canlı ekran yüzü (göz kırpma, konuşma, duygular).
// API: const r = createRobo2D(el, {base}); r.react('ok'|'clap'|'win'|'no'|'hint'|'wave'|'dance'|'hop'|'levelup'); r.talk(bool); r.mood('happy'|'sad'|'surprised'|null); r.look(x,y)
export function createRobo2D(el, opt = {}) {
  const base = opt.base || 'assets/robo/';
  const R = { W: 1218, H: 1292, head: [210, 5, 1007, 745], body: [347, 691, 867, 1292], armL: [100, 712, 446, 876], armR: [775, 712, 1117, 876], pivot: { head: [609, 738], armL: [430, 790], armR: [790, 790] }, screen: [324, 891, 288, 676] };
  const pct = (v, t) => (v / t * 100) + '%';
  const box = document.createElement('div'); box.className = 'r2d';
  box.style.cssText = 'position:relative;width:100%;height:100%;pointer-events:none;';
  const stage = document.createElement('div');
  stage.style.cssText = `position:absolute;left:50%;bottom:4%;height:92%;aspect-ratio:${R.W}/${R.H};transform-origin:50% 100%;`;
  box.appendChild(stage);
  const shadow = document.createElement('div');
  shadow.style.cssText = 'position:absolute;left:50%;bottom:2%;width:58%;height:7%;margin-left:-29%;border-radius:50%;background:radial-gradient(closest-side,rgba(0,0,0,.28),rgba(0,0,0,0));';
  box.insertBefore(shadow, stage);
  function part(name, piv) {
    const b = R[name], d = document.createElement('div');
    d.style.cssText = `position:absolute;left:${pct(b[0], R.W)};top:${pct(b[1], R.H)};width:${pct(b[2] - b[0], R.W)};height:${pct(b[3] - b[1], R.H)};` +
      (piv ? `transform-origin:${pct(piv[0] - b[0], b[2] - b[0])} ${pct(piv[1] - b[1], b[3] - b[1])};` : '') + 'will-change:transform;';
    const im = new Image(); im.src = base + name + '.webp'; im.draggable = false; im.alt = '';
    im.style.cssText = 'width:100%;height:100%;display:block;pointer-events:none';
    d.appendChild(im); return d;
  }
  const armL = part('armL', R.pivot.armL), armR = part('armR', R.pivot.armR), body = part('body', [609, 1292]), head = part('head', R.pivot.head);
  stage.append(armL, armR, body, head);
  // yüz: baş katmanının içinde, ekranın üstünde bir canvas
  const fc = document.createElement('canvas'); const s = R.screen, hb = R.head;
  fc.style.cssText = `position:absolute;left:${pct(s[0] - hb[0], hb[2] - hb[0])};top:${pct(s[2] - hb[1], hb[3] - hb[1])};width:${pct(s[1] - s[0], hb[2] - hb[0])};height:${pct(s[3] - s[2], hb[3] - hb[1])};pointer-events:none`;
  head.appendChild(fc);
  const g = fc.getContext('2d');
  // aksesuarlar: görsel yolu (assets/wear/x.webp) ya da emoji
  const acc = {};
  const FIT = { // yer: baş (head), gövde (body), arka (stage, gövdenin arkası), kutu (box)
    cap: ['head', 'left:16%;width:68%;bottom:58%'], explorer: ['head', 'left:12%;width:76%;bottom:60%'], crown: ['head', 'left:24%;width:52%;bottom:66%'],
    grad: ['head', 'left:14%;width:72%;bottom:62%'], bow: ['head', 'left:52%;width:34%;bottom:64%;transform:rotate(14deg)'], phones: ['head', 'left:-30%;width:160%;top:-58%'],
    sun: ['head', 'left:20%;width:60%;top:52%'], glass: ['head', 'left:20%;width:60%;top:50%'],
    bowtie: ['body', 'left:33%;width:34%;top:9%'], scarf: ['body', 'left:20%;width:60%;top:4%'],
    cape: ['back', 'left:20%;width:60%;top:52%'], backpack: ['back', 'left:31%;width:38%;top:46%'],
    dog: ['box', 'left:70%;bottom:0;width:36%'], cat: ['box', 'left:72%;bottom:0;width:32%'], bird: ['box', 'left:74%;bottom:0;width:28%'], drone: ['box', 'left:74%;bottom:64%;width:32%']
  };
  const SLOT = { hat: ['head', 'left:30%;width:40%;top:-12%'], eyes: ['head', 'left:28%;width:44%;top:44%'], neck: ['body', 'left:35%;width:30%;top:8%'], back: ['back', 'left:25%;width:50%;top:52%'], pet: ['box', 'left:78%;bottom:2%;width:30%'] };
  function setWear(w = {}) {
    for (const k of Object.keys(SLOT)) { if (acc[k]) { acc[k].remove(); delete acc[k]; } const ch = w[k]; if (!ch) continue;
      const isImg = /\//.test(ch), key = isImg ? ch.split('/').pop().replace(/\.\w+$/, '') : '';
      const [where, css] = (isImg && FIT[key]) || SLOT[k];
      let e;
      if (isImg) { e = new Image(); e.src = ch; e.alt = ''; e.draggable = false; e.style.cssText = 'position:absolute;pointer-events:none;height:auto;filter:drop-shadow(0 4px 4px rgba(0,0,0,.22));' + css; }
      else { e = document.createElement('div'); e.textContent = ch; e.dataset.emo = k; e.style.cssText = 'position:absolute;pointer-events:none;text-align:center;line-height:1;filter:drop-shadow(0 4px 4px rgba(0,0,0,.25));' + css; }
      if (where === 'head') head.appendChild(e);
      else if (where === 'body') body.appendChild(e);
      else if (where === 'back') { stage.insertBefore(e, stage.firstChild); }
      else box.appendChild(e);
      acc[k] = e; }
    fitAcc();
  }
  function fitAcc() { const h = stage.getBoundingClientRect().height || 300; const F = { hat: .26, eyes: .22, neck: .12, back: .3, pet: .2 }; for (const k in acc) if (acc[k].dataset && acc[k].dataset.emo) acc[k].style.fontSize = (h * F[k]) + 'px'; }

  // ---- durum ----
  const DUR = { ok: 1.2, clap: 1.6, win: 2.6, no: 1.7, hint: 2.6, wave: 1.8, dance: 3.0, hop: 0.7, levelup: 3.0 };
  let act = null, t0 = 0, clock = 0, talking = false, talkT = 0, moodN = null, moodK = 0;
  let blinkAt = 1.5, blinkT = -9, lx = 0, ly = 0, tlx = 0, tly = 0, lookAt = 1;
  const ease = p => p <= 0 ? 0 : p >= 1 ? 1 : p * p * (3 - 2 * p), bump = p => p <= 0 || p >= 1 ? 0 : Math.sin(Math.PI * p);
  function react(n) { if (!DUR[n]) return; act = n; t0 = clock; if (['win', 'dance', 'levelup', 'clap'].includes(n) && opt.onConfetti) opt.onConfetti(); }

  function drawFace(state) {
    const W = fc.clientWidth, H = fc.clientHeight; if (!W) return;
    const d = Math.min(2, window.devicePixelRatio || 1); if (fc.width !== Math.round(W * d)) { fc.width = Math.round(W * d); fc.height = Math.round(H * d); }
    g.setTransform(fc.width / 100, 0, 0, fc.height / 68, 0, 0); // yüz koordinatları: 100 x 68
    g.clearRect(0, 0, 100, 68);
    const C = '#5ff6ff', glow = (b) => { g.shadowColor = 'rgba(95,246,255,.9)'; g.shadowBlur = b * fc.width / 100; };
    const { eye, mouth, ox, oy, open } = state;
    const ex = [31 + ox, 69 + ox], ey = 34 + oy;
    // yanaklar
    g.shadowBlur = 0; g.fillStyle = 'rgba(255,120,150,.75)';
    for (const x of [18, 82]) { g.beginPath(); g.ellipse(x, 49, 6.5, 3.6, 0, 0, Math.PI * 2); g.fill(); }
    glow(3); g.fillStyle = C; g.strokeStyle = C; g.lineCap = 'round'; g.lineWidth = 3.4;
    for (let i = 0; i < 2; i++) {
      const x = ex[i];
      if (eye === 'happy') { g.beginPath(); g.arc(x, ey + 4, 7, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
      else if (eye === 'sad') { g.beginPath(); g.ellipse(x, ey + 2, 6.5, 8 * open, 0, 0, Math.PI * 2); g.fill(); g.shadowBlur = 0; g.fillStyle = '#16233d'; g.beginPath(); g.moveTo(x - 9, ey - 9 + (i ? 4 : 0)); g.lineTo(x + 9, ey - 9 + (i ? 0 : 4)); g.lineTo(x + 9, ey - 3); g.lineTo(x - 9, ey - 3); g.fill(); glow(3); g.fillStyle = C; }
      else if (eye === 'wide') { g.beginPath(); g.ellipse(x, ey, 8.5, 11 * open, 0, 0, Math.PI * 2); g.fill(); }
      else { g.beginPath(); g.ellipse(x, ey, 7, 9.5 * open, 0, 0, Math.PI * 2); g.fill(); }
      if (eye !== 'happy' && open > 0.4) { g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(x + 2.2, ey - 3.8 * open, 2.1, 0, Math.PI * 2); g.fill(); glow(3); g.fillStyle = C; }
    }
    // ağız
    g.lineWidth = 3;
    if (mouth.type === 'open') { g.beginPath(); g.ellipse(50 + ox * 0.6, 49, 5.5, Math.max(0.8, mouth.h), 0, 0, Math.PI * 2); g.fill(); }
    else if (mouth.type === 'sad') { g.beginPath(); g.arc(50 + ox * .6, 55, 6.5, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
    else if (mouth.type === 'o') { g.beginPath(); g.ellipse(50 + ox * .6, 49, 3.6, 4.4, 0, 0, Math.PI * 2); g.stroke(); }
    else { const w = mouth.big ? 9 : 6.5; g.beginPath(); g.arc(50 + ox * .6, 44.5, w, Math.PI * 0.2, Math.PI * 0.8); g.stroke(); }
    g.shadowBlur = 0;
  }

  let last = 0, raf = 0, alive = true;
  function frame(now) {
    raf = 0; if (!alive) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now; clock += dt; const t = clock;
    let y = 0, sq = 1, rot = 0, hR = Math.sin(t * 0.8) * 2.2, hY = 0, aL = -62, aR = 62, spin = 1;
    aL += Math.sin(t * 1.6) * 3; aR -= Math.sin(t * 1.6) * 3;
    let eye = 'normal', mouth = { type: 'smile' }, open = 1, ox = 0, oy = 0;
    if (t > lookAt) { tlx = (Math.random() - .5) * 6; tly = (Math.random() - .5) * 3; lookAt = t + 1.4 + Math.random() * 3; }
    lx += (tlx - lx) * Math.min(1, dt * 5); ly += (tly - ly) * Math.min(1, dt * 5); ox = lx; oy = ly;
    const breath = Math.sin(t * 2.3) * 0.012;
    if (act) {
      const e = t - t0, p = e / DUR[act];
      if (p >= 1) act = null;
      else if (act === 'ok' || act === 'hop') { const pj = Math.min(1, e / 0.65); y = 0.12 * bump(pj); sq = pj < .12 ? 1 - .08 * bump(pj / .12) : 1 + .05 * bump(pj); const up = bump(Math.min(1, e / DUR[act])); aL = -62 + 150 * up; aR = -aL; eye = 'happy'; mouth = { type: 'smile', big: 1 }; }
      else if (act === 'clap') { const k = ease(Math.min(1, e / .2)) * (1 - ease((e - (DUR.clap - .25)) / .25)); const c = Math.abs(Math.sin(e * 12)); aL = -62 + k * (100 + 40 * c); aR = -aL; y = .03 * Math.abs(Math.sin(e * 6)) * k; eye = 'happy'; mouth = { type: 'smile', big: 1 }; }
      else if (act === 'win' || act === 'dance' || act === 'levelup') { const pj = (e % .8) / .8; y = (act === 'levelup' ? .06 : .13) * bump(pj); sq = 1 + .05 * bump(pj); aL = 70 + Math.sin(e * 9) * 35; aR = -70 - Math.sin(e * 9 + 1) * 35; rot = act === 'dance' ? Math.sin(e * 6) * 7 : 0; hR = Math.sin(e * 6) * 8; eye = 'happy'; mouth = { type: 'smile', big: 1 }; if (act === 'win' && e < 1) spin = Math.cos(ease(e) * Math.PI * 2); }
      else if (act === 'no') { const a = ease(Math.min(1, e / .3)), b = ease((e - .8) / .4); hR = 9 * a * (1 - b); hY = 3 * a * (1 - b); eye = e < .9 ? 'sad' : 'normal'; mouth = { type: e < .9 ? 'sad' : 'smile' }; aR = 62 - 152 * b * (1 - ease((e - 1.4) / .3)); sq = 1 - .03 * a * (1 - b); if (e > .8) hY += Math.sin((e - .8) * 14) * 2 * (1 - ease((e - .8) / .7)); }
      else if (act === 'hint') { const a = ease(Math.min(1, e / .4)) * (1 - ease((e - (DUR.hint - .35)) / .35)); hR = -8 * a; aR = 62 - 160 * a; oy = -4 * a; ox = 3 * a; mouth = { type: 'o' }; eye = 'normal'; }
      else if (act === 'wave') { const a = ease(Math.min(1, e / .3)) * (1 - ease((e - (DUR.wave - .3)) / .3)); aR = 62 - (128 + Math.sin(e * 13) * 22) * a; hR = 5 * a; eye = 'happy'; mouth = { type: 'smile', big: 1 }; }
    }
    if (moodN === 'sad' && !act) { eye = 'sad'; mouth = { type: 'sad' }; }
    if (moodN === 'surprised' && !act) { eye = 'wide'; mouth = { type: 'o' }; }
    if (t > blinkAt) { blinkT = t; blinkAt = t + 2 + Math.random() * 3.5; }
    if (t - blinkT < .13 && eye !== 'happy') open = .1;
    if (talking) { talkT += dt; const h = (1 + 4.2 * Math.abs(Math.sin(talkT * 15))) * (.6 + .4 * Math.sin(talkT * 4.7)); mouth = { type: 'open', h }; }
    const H = stage.clientHeight || 300;
    stage.style.transform = `translate(-50%,${-y * H}px) rotate(${rot}deg) scale(${spin * (1 + breath * .5) / Math.sqrt(sq)},${sq * (1 + breath)})`;
    head.style.transform = `translateY(${hY}%) rotate(${hR}deg)`;
    armL.style.transform = `rotate(${aL}deg)`; armR.style.transform = `rotate(${aR}deg)`;
    const front = act === 'hint' || act === 'wave' || act === 'no'; armR.style.zIndex = front ? 3 : 0; armL.style.zIndex = 0; body.style.zIndex = 1; head.style.zIndex = 2;
    shadow.style.transform = `scale(${1 - y * 2})`; shadow.style.opacity = 1 - y * 3;
    drawFace({ eye, mouth, ox, oy, open });
    raf = requestAnimationFrame(frame);
  }
  el.appendChild(box);
  const ro = window.ResizeObserver ? new ResizeObserver(fitAcc) : null; ro && ro.observe(stage);
  raf = requestAnimationFrame(frame);
  return {
    el: box, react, setWear,
    talk(v) { talking = !!v; if (!v) talkT = 0; },
    mood(m) { moodN = m || null; },
    mount(p) { if (p && box.parentNode !== p) p.appendChild(box); },
    dispose() { alive = false; ro && ro.disconnect(); box.remove(); }
  };
}
