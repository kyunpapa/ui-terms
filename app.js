const el = id => document.getElementById(id);
const byId = id => TERMS.find(t => t.id === id);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* 예시 하나를 화면에 올린다. 다시 올리면 이전 이벤트와 타이머를 모두 정리한다. */
function mount(root, term, o, onAsk = () => {}) {
  root._end && root._end(); const g = root.querySelector(':scope>.ghost');
  const ac = new AbortController(), T = new Set(), off = [];
  const c = {
    still, ask: a => root._auto || onAsk(a),
    on: (n, e, f) => n.addEventListener(e, f, { signal: ac.signal }),
    later: (f, ms) => { const t = setTimeout(() => { T.delete(t); f(); }, ms); T.add(t); return t; },
    clear: () => { T.forEach(clearTimeout); T.clear(); }, off: f => off.push(f)
  };
  root._end = () => { ac.abort(); c.clear(); off.forEach(f => f()); };
  root.innerHTML = term.demo(o); if (g) root.append(g);
  term.run && term.run(root, c, o);
}

/* ── 자동 재생 ── */
let playing = store.get('ui-play', !still);
const subs = new Set();
const HALT = Symbol();
function morph(a, b) {
  if (a.nodeType != b.nodeType || a.tagName != b.tagName || a.childNodes.length != b.childNodes.length) return a.replaceWith(b);
  if (a.nodeType == 3) { if (a.data != b.data) a.data = b.data; return; }
  [...a.attributes].forEach(x => b.hasAttribute(x.name) || a.removeAttribute(x.name));
  [...b.attributes].forEach(x => a.getAttribute(x.name) != x.value && a.setAttribute(x.name, x.value));
  const B = [...b.childNodes]; [...a.childNodes].forEach((n, i) => morph(n, B[i]));
}
/* 배치가 바뀔 때 이전 자리에서 새 자리로 이어지게 한다 */
function flip(root, change) {
  const q = '.card,.tile,.mas>div,.hero>div,.cd,.flp', get = () => [...root.querySelectorAll(q)], was = new Map(get().map(n => [n, n.getBoundingClientRect()]));
  change(); if (still) return;
  get().forEach(n => { const a = was.get(n), b = n.getBoundingClientRect(); if (!a) return n.animate([{ opacity: 0 }, { opacity: 1 }], 350); if (!b.width || (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.width - b.width) + Math.abs(a.height - b.height) < 1)) return; n.animate([{ transformOrigin: '0 0', transform: `translate(${a.x - b.x}px,${a.y - b.y}px) scale(${a.width / b.width},${a.height / b.height})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 600, easing: 'cubic-bezier(.16,1,.3,1)' }); });
}
function loop(root, term, o, onAsk, delay = 700) {
  root._stop?.(); const script = AUTO[term.id]; root.classList.toggle('hascap', /cyc/.test(script));
  let live = true, seen = false, idle, run = 0; const ac = new AbortController(), sig = { signal: ac.signal };
  const io = new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; }, { threshold: .25 }); io.observe(root);
  const drop = () => { root._auto = false; root.querySelector(':scope>.ghost')?.remove(); root.querySelectorAll('.hov').forEach(x => x.classList.remove('hov')); };
  const halt = () => { run++; drop(); };
  const go = async wait => {
    if (!script || !playing || !live) return;
    const me = ++run, ok = () => { if (!live || me != run) throw HALT; };
    const nap = async ms => { for (let t = 0; t < ms;) { await new Promise(r => setTimeout(r, Math.min(ms - t, 120))); ok(); if (seen && !document.hidden) t += 120; } };
    const pt = async (n, press, dx, dy) => {
      if (!n) return; let g = root.querySelector(':scope>.ghost');
      if (!g) { g = document.createElement('i'); g.className = 'ghost'; g.style.left = '60%'; g.style.top = '80%'; root.append(g); void g.offsetWidth; }
      const R = root.getBoundingClientRect(), b = n.getBoundingClientRect();
      if (dx != null) { g.style.left = b.x - R.x + b.width / 2 + dx + 'px'; g.style.top = b.y - R.y + b.height / 2 + dy + 'px'; } else g.style.left = b.x - R.x + b.width * (b.width > 60 ? .8 : .62) + 'px', g.style.top = b.y - R.y + b.height * (b.height > 60 ? .7 : .82) + 'px'; await nap(620);
      if (press) { g.classList.add('dn'); await nap(140); g.classList.remove('dn'); }
    };
    const tween = async (from, to, ms, f) => { const t0 = performance.now(); for (;;) { await new Promise(r => setTimeout(r, 16)); ok(); const k = Math.min(1, (performance.now() - t0) / ms); f(from + (to - from) * (k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2)); if (k == 1) return; } };
    const at = (q, i = 0) => root.querySelectorAll(q)[i], input = n => n.dispatchEvent(new Event('input', { bubbles: true }));
    const hush = () => root.querySelectorAll('[role=status]').forEach(x => x.setAttribute('aria-live', 'off'));
    const a = {
      st: o, wait: nap, has: q => !!at(q), reset: () => { mount(root, term, o, onAsk); hush(); },
      click: async (q, i) => { await pt(at(q, i), true); at(q, i)?.click(); },
      hover: async (q, i) => { await pt(at(q, i)); root.querySelectorAll('.hov').forEach(x => x.classList.remove('hov')); at(q, i)?.classList.add('hov'); },
      type: async (q, s) => { const n = at(q); await pt(n, true); n.value = ''; input(n); for (const ch of s) { await nap(130); n.value += ch; input(n); } },
      scroll: async (q, y, ms = 1200) => { const n = at(q); await tween(n.scrollTop, Math.min(y, n.scrollHeight - n.clientHeight), ms, v => n.scrollTop = v); },
      step: (q, i) => { const n = at(q); return n.children[i].offsetLeft - n.children[i - 1].offsetLeft; },
      slideX: async (q, x, ms, end) => { const n = at(q); n.style.scrollSnapType = 'none'; await tween(n.scrollLeft, x, ms, v => n.scrollLeft = v); if (end) n.style.scrollSnapType = ''; },
      tap: async (q, i, dx, dy) => { const n = at(q, i); await pt(n, true, dx, dy); const b = n.getBoundingClientRect(); n.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: b.x + b.width / 2 + dx, clientY: b.y + b.height / 2 + dy })); },
      sweep: async (vals, ms, rest) => { const n = at('input[type=range]'); for (const v of vals) { await tween(+n.value, v, ms, x => { n.value = x; input(n); }); await nap(rest); } },
      slide: async (q, x, y) => { const n = at(q), w = n.parentElement, mx = (w.clientWidth - n.offsetWidth) / 2, my = (w.clientHeight - n.offsetHeight) / 2, [px, py] = (n.style.translate || '0px 0px').split(' ').map(parseFloat), tx = Math.max(-mx, Math.min(mx, x)), ty = Math.max(-my, Math.min(my, y)); await tween(0, 1, 1300, k => n.style.translate = `${px + (tx - px) * k}px ${(py || 0) + (ty - (py || 0)) * k}px`); await nap(400); },
      cyc: async (k, vals, ms = 1900, also) => { for (const v of vals) { const s = { ...o, ...also, [k]: v }, d = document.createElement('div'); d.innerHTML = term.demo(s); flip(root, () => morph(root.firstElementChild, d.firstElementChild)); cap(root, term, k, v); await nap(ms); } }
    };
    try { await nap(wait); root._auto = true; hush(); for (;;) { await script(a); await nap(700); } } catch (e) { if (e !== HALT) { drop(); console.error(e); } }
  };
  const mine = e => { if (!e.isTrusted || (e.type == 'focusin' && !root.contains(e.target))) return; halt(); clearTimeout(idle); const again = () => { if (root.contains(document.activeElement) && document.activeElement.matches(':focus-visible')) return idle = setTimeout(again, 3000); mount(root, term, o, onAsk); cap(root); go(300); }; idle = setTimeout(again, 7000); };
  ['pointerdown', 'keydown', 'focusin'].forEach(x => root.addEventListener(x, mine, { ...sig, capture: true }));
  const sub = v => { clearTimeout(idle); if (v) { mount(root, term, o, onAsk); go(200); } else { halt(); mount(root, term, o, onAsk); cap(root); } };
  subs.add(sub);
  root._stop = () => { live = false; halt(); clearTimeout(idle); ac.abort(); io.disconnect(); subs.delete(sub); cap(root); };
  go(delay);
}
/* 자동으로 보여주는 옵션의 이름을 무대 위에 적는다. 고른 옵션과 프롬프트는 그대로 둔다. */
function cap(root, term, k, v) {
  root.querySelector(':scope>.capt')?.remove(); if (!term) return; const x = term.opts.find(x => x.k == k);
  const n = document.createElement('span'); n.className = 'capt'; n.textContent = `${x.l}: ${x.v.find(y => y[0] == v)[1]}`; root.append(n);
}
/* 예시 무대가 아닌 구역도 같은 스위치로 반복한다. 직접 고르면 그 구역은 멈춘다. */
function cycle(area, ms, step) {
  let seen = false, off = false; new IntersectionObserver(e => seen = e[e.length - 1].isIntersecting, { threshold: .25 }).observe(area);
  ['pointerdown', 'keydown'].forEach(t => area.addEventListener(t, e => { if (e.isTrusted) off = true; }, true));
  subs.add(v => { if (v) off = false; }); setInterval(() => playing && seen && !off && !document.hidden && step(), ms);
}
function setPlay(v) { playing = v; store.set('ui-play', v); [...subs].forEach(f => f(v)); playUI(); }
const playUI = () => document.querySelectorAll('.play').forEach(b => { b.classList.toggle('off', !playing); b.setAttribute('aria-label', playing ? '자동 재생 멈추기' : '자동 재생 켜기'); const t = b.querySelector('span'); if (t) t.textContent = playing ? '자동 재생 멈추기' : '자동 재생 켜기'; });
document.querySelectorAll('.play').forEach(b => b.addEventListener('click', () => setPlay(!playing)));

const defs = t => Object.fromEntries((t.opts || []).map(x => [x.k, x.v[0][0]]));

let snT;
function say(m) { const s = el('snack'); s.textContent = m; s.classList.add('on'); clearTimeout(snT); snT = setTimeout(() => s.classList.remove('on'), 2400); }
async function copy(text, btn) {
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch {
    const a = document.createElement('textarea'); a.value = text; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select();
    try { ok = document.execCommand('copy'); } catch {} a.remove(); btn.focus({ preventScroll: true });
  }
  if (!ok) return say('복사하지 못했습니다. 문장을 직접 선택해 복사해 주세요.');
  const t = btn.dataset.t ||= btn.textContent; btn.style.minWidth = btn.offsetWidth + 'px'; btn.setAttribute('aria-live', 'polite'); btn.textContent = '복사했습니다'; clearTimeout(btn._t); btn._t = setTimeout(() => btn.textContent = t, 1600);
}
function seg(root, cb) { root.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; [...root.querySelectorAll('button')].forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); cb([...root.querySelectorAll('button')].indexOf(b), b); }); }

/* ── 첫 화면: 누르면 이름이 나오는 화면 ── */
const NAMES = {
  bar: ['내비게이션 바', 'Navigation bar', '지금 어디인지와 주요 메뉴를 보여주는 윗줄', 'sticky'],
  badge: ['배지', 'Badge', '개수나 상태를 알려주는 작은 표시', 'badge'],
  srch: ['검색창', 'Search field', '입력하면 후보를 보여주는 자동완성과 함께 씁니다', 'autocomplete'],
  banner: ['캐러셀', 'Carousel', '옆으로 넘겨 보는 배너', 'carousel'],
  chip: ['칩', 'Chip', '조건을 고르는 알약 모양 버튼', 'chip'],
  card: ['카드', 'Card', '이미지와 이름, 가격을 묶은 한 단위', 'card'],
  tab: ['탭 바', 'Tab bar', '앱 아래쪽에 고정된 주요 메뉴', 'tabbar']
};
el('phone').innerHTML = `<div class="hs hs-bar" data-n="bar"><button data-n="bar" aria-label="윗줄 메뉴"><b>스킨케어</b></button><button class="bg" data-n="badge" aria-label="장바구니 숫자"><svg viewBox="0 0 48 48" width="26" height="26" aria-hidden="true"><path d="M10 16h28l3 26H7zM17 16a7 7 0 0 1 14 0" fill="none" stroke="currentColor" stroke-width="3.500" stroke-linejoin="round"/></svg><em>2</em></button></div>
<button class="hs" data-n="srch"><span class="fk">어떤 제품을 찾으세요?</span></button>
<button class="hs ban" data-n="banner"><span class="pic-jar">${fr('jar', 104)}<b>매일 쓰는<br>수분 크림</b></span><span class="pic-bottle">${fr('bottle', 80)}</span></button>
<div class="hs chs">${['전체', '크림', '앰플', '선케어'].map((t, i) => `<button data-n="chip" class="chip ${i ? '' : 'on'}">${t}</button>`).join('')}</div>
<div class="hs crd">${[P[2], P[5]].map(p => `<button data-n="card" class="card"><span class="pic pic-${p.id}">${fr(p.id, 74)}</span><b>${p.n}</b><span>${p.p}</span></button>`).join('')}</div>
<button class="hs tb" data-n="tab">${['홈', '찾기', '찜', '내 정보'].map((t, i) => `<span class="${i ? '' : 'on'}">${t}</span>`).join('')}</button>`;
function name(k, b) {
  const n = NAMES[k]; el('nm').textContent = n[0]; el('ne').textContent = n[1]; el('nd').textContent = n[2]; el('nl').href = '#' + n[3];
  el('phone').querySelectorAll('.sel').forEach(x => x.classList.remove('sel')); b.classList.add('sel');
}
el('phone').addEventListener('click', e => { const b = e.target.closest('button[data-n]'); if (b) name(b.dataset.n, b); });
name('chip', el('phone').querySelectorAll('[data-n=chip]')[1]);
{ const seq = [['card', 0], ['badge', 0], ['banner', 0], ['tab', 0], ['srch', 0], ['chip', 1]]; let i = 0; const tag = document.querySelector('.tag'); tag.setAttribute('aria-live', 'off');
  el('phone').addEventListener('pointerdown', () => tag.setAttribute('aria-live', 'polite')); el('phone').addEventListener('keydown', () => tag.setAttribute('aria-live', 'polite'));
  cycle(document.querySelector('.named'), 2200, () => { const [k, n] = seq[i++ % seq.length]; name(k, el('phone').querySelectorAll(`button[data-n=${k}]`)[n]); }); }

/* ── 용어 찾기 ── */
const known = k => { const v = store.get(k, []); return Array.isArray(v) ? v.filter(byId) : []; };
let favs = known('ui-favs').slice(0, 10), seen = known('ui-seen'), seenT;
/* 내 고정 조건: 복사할 때마다 끝에 붙는 한 줄 (이 브라우저에만 저장) */
const rule = (v => ({ text: typeof v?.text == 'string' ? v.text : '모바일 390px 기준으로 맞추고, 기존 기능은 깨지 말고 해줘.', on: v?.on === true }))(store.get('ui-rule', null));
const ruled = () => rule.on ? rule.text.trim() : '';
let cat = 'all', cur, st = {}, ask = '';
el('cats').innerHTML = [['all', '전체'], ...CATS].map(([k, n]) => `<button data-c="${k}" class="${k == 'all' ? 'on' : ''}" aria-pressed="${k == 'all'}">${n}</button>`).join('');
seg(el('cats'), (i, b) => { cat = b.dataset.c; list(); const f = found(); if (f.length && !f.includes(cur)) show(f[0]); });
const norm = s => s.toLowerCase().replace(/[\s·/&()“”"']/g, '');
/* 조사가 붙어도 찾도록 단어 앞부분까지 비교해 점수를 매긴다 */
function score(t, q) {
  const n = norm(t.ko + t.en), all = norm(t.ko + t.en + t.say + t.desc), Q = norm(q);
  if (!Q) return 1; if (n.startsWith(Q)) return 100; if (n.includes(Q)) return 80; if (all.includes(Q)) return 40;
  return q.toLowerCase().split(/\s+/).map(norm).filter(w => w.length > 1).reduce((s, w) => s + (all.includes(w) ? w.length + 1 : w.length > 2 && all.includes(w.slice(0, -1)) ? w.length - 1 : 0), 0);
}
function found() {
  const q = el('q').value; let l = TERMS.filter(t => cat == 'all' || t.cat == cat).map(t => [score(t, q), t]).filter(x => x[0] > 0);
  if (q.trim()) { l.sort((a, b) => b[0] - a[0]); const m = l[0]?.[0] || 0; l = l.filter(x => x[0] >= m * .4).slice(0, 12); }
  return l.map(x => x[1]);
}
function list() {
  const f = found(), q = el('q').value.trim(); let last = '';
  el('list').innerHTML = f.map(t => { const h = !q && t.cat != last ? `<h4>${CATS.find(c => c[0] == t.cat)[1]}</h4>` : ''; last = t.cat; return `${h}<button data-id="${t.id}" class="${t == cur ? 'on' : ''}" ${t == cur ? 'aria-current="true"' : ''}>${t.ko}</button>`; }).join('') || `<p>맞는 용어가 없습니다. “아래에서 올라오는”처럼 모양이나 움직임으로 써 보세요.</p>`;
}
el('q').addEventListener('input', () => {
  if (cat != 'all' && el('q').value) { cat = 'all'; [...el('cats').children].forEach((b, i) => { b.classList.toggle('on', !i); b.setAttribute('aria-pressed', !i); }); }
  const f = found(); if (el('q').value.trim() && f[0] && f[0] != cur) show(f[0], false); list();
});
function draw(wait = 700) {
  ask = cur.ask(st); const setAsk = a => { ask = a; el('dp').textContent = a; basketBtn(); }; setAsk(ask);
  mount(el('stage'), cur, st, setAsk); loop(el('stage'), cur, st, setAsk, wait);
}
function show(t, hash = true, note = true) {
  cur = t; st = defs(t);
  el('dk').textContent = t.ko; el('de').textContent = t.en; el('dd').textContent = t.desc; el('da').textContent = t.act;
  el('do').innerHTML = (t.opts || []).map(o => `<div class="seg" role="group" aria-label="${o.l}" data-k="${o.k}"><span>${o.l}</span>${o.v.map((v, i) => `<button data-v="${v[0]}" class="${i ? '' : 'on'}" aria-pressed="${!i}">${v[1]}</button>`).join('')}</div>`).join('');
  el('do').querySelectorAll('.seg').forEach(s => seg(s, (i, b) => { st = { ...st, [s.dataset.k]: b.dataset.v }; if (t.sync) { st = t.sync(st, s.dataset.k); el('do').querySelectorAll('.seg').forEach(g => g.querySelectorAll('button').forEach(x => { const on = x.dataset.v == st[g.dataset.k]; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); })); } draw(3200); }));
  draw(); list();
  const b = el('list').querySelector('.on'), L = el('list');
  if (b) L.scrollTo({ top: b.offsetTop - L.clientHeight / 2, left: b.offsetLeft - L.clientWidth / 2 });
  if (hash) history.replaceState(null, '', '#' + t.id);
  quick(); clearTimeout(seenT); if (note) seenT = setTimeout(() => remember(t.id), 1500);
}
el('list').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { show(byId(b.dataset.id)); el('list').querySelector('.on')?.focus({ preventScroll: true }); reveal(); } });
el('list').addEventListener('keydown', e => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const f = found(), t = f[f.indexOf(cur) + d]; if (t) { show(t); el('list').querySelector('.on').focus({ preventScroll: true }); reveal(); } });
el('dc').addEventListener('click', e => copy(ruled() ? `${ask}\n${ruled()}` : ask, e.currentTarget));

/* 상세 제목으로 이동. 헤더에 가려지거나 화면 밖일 때, 또는 링크로 열었을 때 쓴다. */
function jump(how = still ? 'instant' : 'smooth') { el('det').scrollIntoView({ behavior: how, block: 'start' }); }
function reveal() { const r = el('dk').getBoundingClientRect(), top = document.querySelector('.nav').getBoundingClientRect().bottom + 12; if (r.top < top || r.bottom > innerHeight - 160) jump(); }
/* 주소의 #용어 로 바로 열기 */
function route(scroll) {
  const t = byId(decodeURIComponent(location.hash.slice(1))); if (!t) return false;
  el('q').value = ''; cat = 'all'; [...el('cats').children].forEach((b, i) => { b.classList.toggle('on', !i); b.setAttribute('aria-pressed', !i); });
  show(t, false); if (scroll) { el('det').focus({ preventScroll: true }); jump(); } return true;
}
addEventListener('hashchange', () => route(true));
/* 이미 열려 있는 용어의 링크를 다시 눌러도 이동한다 */
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (a && a.hash == location.hash && byId(a.hash.slice(1))) { e.preventDefault(); route(true); } });
el('q').addEventListener('keydown', e => { if (e.key == 'Enter' && !e.isComposing && found().length) { e.preventDefault(); jump(); remember(cur.id); } });

/* ── 즐겨찾기와 최근 본 용어 (이 브라우저에만 저장) ── */
function quick() {
  const box = el('quick'), had = box.contains(document.activeElement) && document.activeElement.dataset.id;
  const chip = t => `<button data-id="${t.id}" class="${t == cur ? 'on' : ''}" ${t == cur ? 'aria-current="true"' : ''}>${t.ko}</button>`;
  const r = seen.filter(i => i != cur.id && !favs.includes(i)).slice(0, 5);
  box.innerHTML = `<div class="qg qf" role="group" aria-label="즐겨찾기"><b>즐겨찾기</b><div>${favs.map(i => chip(byId(i))).join('') || '<p>자주 찾는 용어를 열고 별표를 누르면 여기에 고정됩니다.</p>'}</div></div>`
    + (r.length ? `<div class="qg" role="group" aria-label="최근 본 용어"><b>최근 본 용어</b><div>${r.map(i => chip(byId(i))).join('')}<button class="lnk" data-clear>지우기</button></div></div>` : '');
  if (had) box.querySelector(`[data-id="${had}"]`)?.focus({ preventScroll: true });
  const on = favs.includes(cur.id); el('fav').classList.toggle('on', on); el('fav').setAttribute('aria-pressed', on);
}
function remember(id) { seen = [id, ...seen.filter(x => x != id)].slice(0, 12); store.set('ui-seen', seen); quick(); }
el('quick').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if ('clear' in b.dataset) { seen = []; store.set('ui-seen', seen); quick(); el('fav').focus({ preventScroll: true }); return say('최근 본 용어를 지웠습니다.'); }
  if (cat != 'all' || el('q').value) { el('q').value = ''; el('cats').firstElementChild.click(); }
  remember(cur.id); show(byId(b.dataset.id)); remember(b.dataset.id); reveal();
});
el('fav').addEventListener('click', () => {
  const on = favs.includes(cur.id);
  if (!on && favs.length >= 10) return say('즐겨찾기는 10개까지 담을 수 있습니다. 하나를 빼고 다시 눌러 주세요.');
  favs = on ? favs.filter(x => x != cur.id) : [...favs, cur.id]; store.set('ui-favs', favs); quick(); say(on ? `${cur.ko}, 즐겨찾기에서 뺐습니다.` : `${cur.ko}, 즐겨찾기에 고정했습니다.`);
});

/* ── 담기 ── */
let bag = store.get('ui-bag', []).filter(x => byId(x.id));
const has = id => bag.find(x => x.id == id);
function basketBtn() { const b = has(cur.id); el('db').textContent = !b ? '조립에 담기' : b.ask == ask ? '담은 용어 빼기' : '바뀐 내용으로 담기'; }
el('db').addEventListener('click', () => {
  const b = has(cur.id);
  if (b && b.ask == ask) { bag = bag.filter(x => x != b); say(`${cur.ko}, 조립에서 뺐습니다.`); }
  else { if (b) b.ask = ask; else bag.push({ id: cur.id, ask }); say(`${cur.ko}, 조립에 담았습니다. 모두 ${bag.length}개입니다.`); }
  bagDraw(); basketBtn();
});

/* ── 같은 부탁 비교 ── */
const link = (id, t) => `<a href="#${id}">${t}</a>`;
const VS = [
  { q: '“화장품 상품 목록을<br>예쁘고 깔끔하게 만들어줘.”', h: `<div class="vbad"><h4>화장품 상품 목록</h4><p>다양한 화장품을 만나보세요! 많은 제품이 준비되어 있습니다.</p>${P.slice(0, 4).map(p => `<div>${fr(p.id, 40)}<b>${p.n}</b><b>${p.p}</b><button tabindex="-1">구매</button><button tabindex="-1">찜</button><button tabindex="-1">공유</button></div>`).join('')}</div>` },
  { q: `“상품을 3열 ${link('grid', '그리드')}에 맞춘 ${link('card', '카드')}로 놓고, 이름과 용량에 ${link('hierarchy', '위계')}를 줘. 위에는 ${link('chip', '필터 칩')}, 새 상품에는 ${link('badge', '배지')}. 카드 간격은 20px.”`, h: `<div class="vgood"><h4>스킨케어</h4><div class="chips">${['전체', '크림', '앰플', '선케어'].map((t, i) => `<span class="chip ${i ? '' : 'on'}">${t}</span>`).join('')}</div><div class="gr" style="grid-template-columns:repeat(3,1fr);gap:20px">${P.slice(0, 6).map((p, i) => card(p, i == 1 ? 'new' : '')).join('')}</div></div>` }
];
const vs = i => { el('vq').innerHTML = VS[i].q; el('vr').innerHTML = VS[i].h; }; seg(el('vs'), vs); vs(1);

/* ── 헷갈리는 짝 ── */
const PAIRS = [
  ['modal', 'popover', '답을 들어야 할 때', '곁들여 보여줄 때', '뒤 화면을 막고 결정을 기다립니다. 되돌릴 수 없는 일에 씁니다.', '누른 자리 옆에 뜨고 뒤 화면을 막지 않습니다. 메뉴처럼 가벼운 선택에 씁니다.'],
  ['toast', 'undo', '알리기만 할 때', '되돌릴 수 있을 때', '결과만 알려주고 사라집니다. 누를 것이 없습니다. (토스트)', '알림 안에 “실행 취소” 같은 버튼이 하나 있습니다. (스낵바)'],
  ['drawer', 'sheet', '옆에서', '아래에서', '메뉴나 장바구니처럼 세로로 긴 내용에 어울립니다.', '모바일에서 엄지로 고르는 짧은 선택지에 어울립니다.'],
  ['skeleton', 'progress', '얼마나 걸릴지 모를 때', '진행률을 알 때', '곧 들어올 내용의 모양을 미리 보여줍니다.', '남은 양을 숫자로 알려줍니다. 업로드처럼 긴 작업에 씁니다.'],
  ['toggle', 'disabled', '누르면 바로 적용', '제출해야 적용', '설정처럼 켜는 순간 반영됩니다. (토글)', '체크해 두고 버튼을 눌러야 끝납니다. (체크박스)'],
  ['debounce', 'throttle', '멈춘 뒤 한 번', '일정한 간격으로', '입력이 끝나기를 기다립니다. 검색창에 씁니다.', '계속되는 동안 띄엄띄엄 실행합니다. 스크롤에 씁니다.'],
  ['aspect', 'objectfit', '칸의 모양', '칸 안의 사진', '이미지가 놓일 칸의 가로세로 비율을 정합니다.', '그 칸에 사진을 채울지, 전부 보여줄지 정합니다.']
];
el('pp').innerHTML = ['모달과 팝오버', '토스트와 스낵바', '드로어와 바텀시트', '스켈레톤과 프로그레스 바', '토글과 체크박스', '디바운스와 스로틀', '화면 비율과 이미지 맞춤'].map((t, i) => `<button class="${i ? '' : 'on'}" aria-pressed="${!i}">${t}</button>`).join('');
function pair(i) {
  const p = PAIRS[i]; [...el('duo').children].forEach(d => { const s = d.querySelector('.stage'); s?._stop?.(); s?._end?.(); });
  el('duo').innerHTML = [0, 1].map(k => `<div><div class="stage"></div><h3>${p[2 + k]}</h3><p>${p[4 + k]}</p><a href="#${p[k]}">${byId(p[k]).ko} 프롬프트 보기</a></div>`).join('');
  [...el('duo').querySelectorAll('.stage')].forEach((s, k) => { const t = byId(p[k]); mount(s, t, defs(t)); loop(s, t, defs(t), () => {}, 700 + k * 400); });
}
seg(el('pp'), pair); pair(0);

/* ── 이징 경주 ── */
const LN = [['tube', '일정하게', 'linear'], ['jar', '빠르게 출발해 천천히 멈춤', 'cubic-bezier(.16,1,.3,1)'], ['bottle', '천천히 출발해 빠르게 끝남', 'cubic-bezier(.7,0,.84,0)'], ['metal', '살짝 넘쳤다 돌아옴', 'cubic-bezier(.34,1.56,.64,1)']];
el('lanes').innerHTML = LN.map(l => `<div><p><b>${l[1]}</b><button data-c="${l[2]}" aria-label="${l[1]} 곡선 값 복사">${l[2]}</button></p><div class="ln"><i style="transition-timing-function:${l[2]}">${fr(l[0], 56)}</i></div></div>`).join('');
el('lanes').addEventListener('click', e => { const b = e.target.closest('button'); if (b) copy(`이징은 ${b.dataset.c}로 해줘.`, b); });
const rt = () => { el('ro').textContent = (el('rt').value / 1000).toFixed(1) + '초'; el('lanes').style.setProperty('--t', el('rt').value + 'ms'); }; el('rt').addEventListener('input', rt); rt();
el('rgo').addEventListener('click', () => { const g = el('lanes').classList.toggle('go'); el('rgo').textContent = g ? '되돌아오기' : '출발'; });

cycle(document.querySelector('.race'), 2900, () => el('rgo').click());

/* ── 네 가지 상태 ── */
const head = '<div class="pbar"><b>주문 내역</b></div>';
const SV = [
  ['불러오는 중', '불러오는 동안 실제 항목과 같은 높이의 스켈레톤을 보여줘.', head + '<div class="row sk"><i class="th"></i><div><b></b><span></span></div></div>'.repeat(6)],
  ['비어 있음', '주문이 없으면 이유와 “제품 보러 가기” 버튼을 가운데에 보여줘.', head + `<div class="emp">${fr('dropper', 84)}<h4>아직 주문이 없어요</h4><p>첫 주문을 하면 여기에 표시됩니다.</p><span class="btn">제품 보러 가기</span></div>`],
  ['문제 생김', '불러오지 못하면 무슨 일인지와 “다시 불러오기” 버튼을 보여줘. 입력한 내용은 지우지 마.', head + `<div class="emp"><svg viewBox="0 0 48 48" width="60" height="60" aria-hidden="true"><circle cx="24" cy="24" r="20" fill="none" stroke="#d70015" stroke-width="3"/><path d="M24 13v14M24 33v2.500" stroke="#d70015" stroke-width="4" stroke-linecap="round"/></svg><h4>불러오지 못했어요</h4><p>인터넷 연결을 확인한 뒤 다시 시도해 주세요.</p><span class="btn">다시 불러오기</span></div>`],
  ['내용 있음', '주문이 많아도 최근 것부터 보여주고, 긴 상품명은 한 줄에서 말줄임해줘.', head + P.map(p => row(p)).join('')]
];
el('sv').innerHTML = SV.map((s, i) => `<button class="${i ? '' : 'on'}" aria-pressed="${!i}"><b>${s[0]}</b><span>${s[1]}</span></button>`).join('');
const sv = i => el('sp').innerHTML = SV[i][2]; seg(el('sv'), sv); sv(0);
let si = 0; cycle(document.querySelector('.states'), 2600, () => el('sv').children[si = (si + 1) % 4].click());

/* ── 느낌을 지시로 ── */
const FX = [
  ['답답해 보여요', 'space', '카드 안쪽 여백을 12px에서 28px로 넓히고, 제목과 본문 사이는 12px, 본문과 버튼 사이는 24px로 띄워줘.'],
  ['뭐가 중요한지 모르겠어요', 'hier', '글자 크기를 네 단계로 줄여줘. 제목 30px 굵게, 용량 20px 굵게, 본문 16px, 나머지는 14px 회색으로 해줘.'],
  ['버튼이 안 보여요', 'btn', '“구매하기”만 색을 채운 주 버튼으로 만들고 너비를 꽉 채워줘. 나머지 버튼은 글자만 남겨줘.'],
  ['글이 안 읽혀요', 'read', '본문 색을 #1d1d1f로 진하게, 크기 16px, 행간 1.65로 바꿔줘. 배경과의 대비는 4.5:1 이상으로 해줘.'],
  ['정신없어요', 'calm', '강조색은 파란색 하나만 쓰고, 모든 요소를 왼쪽 정렬로 맞춰줘. 테두리와 배경색은 빼줘.']
];
let fi = 0, fa = 1;
el('fl').innerHTML = FX.map((f, i) => `<button class="${i ? '' : 'on'}" aria-pressed="${!i}">“${f[0]}”</button>`).join('');
el('fv').innerHTML = `<div class="fc"><div class="pic pic-jar">${fr('jar', 120)}</div><div class="ft"><h4>수분 크림</h4><strong>50ml</strong><p>가벼운 보습 크림입니다. 스킨케어 마지막 단계에 적당량을 덜어 얼굴에 고르게 펴 바릅니다.</p><small>30ml와 100ml도 있습니다</small><div class="fb"><span>구매하기</span><span>장바구니</span><span>찜하기</span></div></div></div>`;
const fx = () => { el('fv').className = `fv fx-${FX[fi][1]} ${fa ? 'after' : 'before'}`; el('fp').textContent = FX[fi][2]; };
seg(el('fl'), i => { fi = i; fx(); }); seg(el('ft'), i => { fa = i; fx(); }); fx();
cycle(document.querySelector('.fxb'), 2200, () => el('ft').children[fa ? 0 : 1].click());
el('fc').addEventListener('click', e => copy(FX[fi][2], e.currentTarget));

/* ── 조립하기 ── */
const SC = [
  ['제품 소개 랜딩 페이지', ['hero', 'sticky', 'bento', 'accordion', 'clamp', 'reduced']],
  ['쇼핑몰 상품 목록', ['grid', 'card', 'chip', 'objectfit', 'lineclamp', 'skeleton', 'lazy']],
  ['상품 상세 페이지', ['carousel', 'aspect', 'tabs', 'cta', 'cls', 'toast']],
  ['회원가입 화면', ['validation', 'disabled', 'progress']],
  ['모바일 앱 홈', ['tabbar', 'safearea', 'touch', 'scrollsnap', 'sheet', 'skeleton']],
  ['관리자 화면', ['token', 'component', 'drawer', 'debounce', 'boundary', 'empty']]
];
const TN = [['깔끔하게', '흰 배경에 강조색은 하나만 쓰고, 여백은 넉넉하게, 장식은 최소로 해줘.'], ['따뜻하게', '따뜻한 흰색 배경에 채도가 낮은 색을 쓰고, 모서리를 16px 이상 둥글게 해줘.'], ['또렷하게', '큰 제목과 강한 명도 대비를 쓰고, 그림자 대신 선과 면으로 구분해줘.']];
let tone = 0;
el('bs').innerHTML = SC.map((s, i) => `<option value="${i}">${s[0]}</option>`).join('');
el('bt').innerHTML = TN.map((t, i) => `<button type="button" class="${i ? '' : 'on'}" aria-pressed="${!i}">${t[0]}</button>`).join('');
function bagDraw() {
  store.set('ui-bag', bag); const n = el('cnt'); n.hidden = !bag.length; n.textContent = bag.length; n.setAttribute('aria-label', `담은 용어 ${bag.length}개`);
  el('bk').innerHTML = bag.map(x => `<button type="button" data-id="${x.id}" aria-label="${byId(x.id).ko} 빼기">${byId(x.id).ko}<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="m2 2 8 8m0-8-8 8" stroke="currentColor" stroke-width="1.800" stroke-linecap="round"/></svg></button>`).join('') || '<p>아직 담은 용어가 없습니다. 위에서 “조립에 담기”를 누르거나 아래에서 한 번에 담으세요.</p>';
  const R = ruled(), own = /모바일/.test(R) && /\d+\s*px/i.test(R);
  el('bo').value = `${SC[el('bs').value][0]}를 만들어줘.\n\n분위기\n${TN[tone][1]}\n${bag.length ? `\n들어갈 요소\n${bag.map(x => `- ${byId(x.id).ko}(${byId(x.id).en}): ${x.ask}`).join('\n')}\n` : ''}\n공통 규칙${own ? '' : '\n- 모바일 360px 너비부터 깨지지 않게 해줘.'}\n- 불러오는 중, 비어 있음, 오류 상태를 모두 만들어줘.\n- 키보드만으로 쓸 수 있고 포커스 위치가 보이게 해줘.\n- 움직임 줄이기 설정에서는 애니메이션을 꺼줘.${R ? `\n\n꼭 지킬 조건\n- ${R}` : ''}`.replace('목록를', '목록을').replace('화면를', '화면을').replace('홈를', '홈을');
}
function ruleDraw() {
  store.set('ui-rule', rule); const R = ruled();
  document.querySelectorAll('.rt').forEach(b => b.setAttribute('aria-checked', rule.on)); el('dr').textContent = R; el('dr').hidden = !R; bagDraw();
}
el('ri').value = rule.text;
el('ri').addEventListener('input', () => { rule.text = el('ri').value; if (!rule.text.trim()) rule.on = false; ruleDraw(); });
document.querySelectorAll('.rt').forEach(b => b.addEventListener('click', () => {
  if (!rule.on && !rule.text.trim()) { el('ri').focus(); return say('붙일 문장을 먼저 적어 주세요.'); }
  rule.on = !rule.on; ruleDraw();
}));
el('re').addEventListener('click', () => { el('ri').focus({ preventScroll: true }); el('ri').scrollIntoView({ behavior: still ? 'instant' : 'smooth', block: 'center' }); });
seg(el('bt'), i => { tone = i; bagDraw(); });
el('bs').addEventListener('change', bagDraw);
el('bk').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { bag = bag.filter(x => x.id != b.dataset.id); bagDraw(); basketBtn(); } });
el('br').addEventListener('click', () => { const a = SC[el('bs').value][1].filter(i => !has(i)); a.forEach(i => { const t = byId(i); bag.push({ id: i, ask: t.ask(defs(t)) }); }); bagDraw(); basketBtn(); say(a.length ? `${a.length}개를 담았습니다.` : '이미 모두 담겨 있습니다.'); });
el('bc').addEventListener('click', e => copy(el('bo').value, e.currentTarget));

/* 처음 열 때: 링크의 용어 → 마지막으로 본 용어 → 토스트 */
if (!route(false)) show(byId(seen[0]) || byId('toast'), false, false);
else { requestAnimationFrame(() => jump('instant')); let moved = false; ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(x => addEventListener(x, () => moved = true, { once: true, passive: true })); document.fonts?.ready.then(() => moved || jump('instant')); }
ruleDraw(); basketBtn();
playUI();
