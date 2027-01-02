'use strict';
if (top !== self) { document.body.textContent = ''; throw new Error('framed'); }
const N = 365, KEY = 'segyero-bible-2027', WD = '일월화수목금토';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const svg = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const I = {
  book: svg('<path d="M12 6c-2-1.5-5-2-9-2v14c4 0 7 .5 9 2 2-1.5 5-2 9-2V4c-4 0-7 .5-9 2zM12 6v14"/>'),
  bible: svg('<path d="M6 3h13v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM4 19a2 2 0 0 1 2-2h13M12 6v7M9.500 8.500h5"/>'), down: svg('<path d="M6 9l6 6 6-6"/>'),
  cal: svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  talk: svg('<path d="M4 4h16v12H10l-5 4v-4H4z"/>'),
  people: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 5a3.500 3.500 0 0 1 0 6.500M18 14.500c2.300.8 3.500 2.700 3.500 5.500"/>'),
  left: svg('<path d="M15 5l-7 7 7 7"/>'), right: svg('<path d="M9 5l7 7-7 7"/>'),
  check: svg('<path d="M4 12.500l5.500 5.500L20 6.500"/>'), x: svg('<path d="M5 5l14 14M19 5L5 19"/>')
};

/* ---------- 저장 ---------- */
/* 이 폰에 늘 남는 것(DEV)과 로그인에 딸린 것을 나눔. '로그인 유지'를 안 켜면 뒤의 것은 앱을 닫을 때 사라짐 */
let S = { ver: 'krv', bk: {}, size: 0, code: '', keep: false, memos: {}, pend: null, hello: {}, reads: {}, q: {}, token: '', data: null, guest: false, seen: '' };
const DEV = ['ver', 'bk', 'size', 'code', 'keep', 'memos', 'pend', 'hello'], pickS = f => Object.fromEntries(Object.entries(S).filter(([k]) => f(k)));
const save = () => {
  const stay = S.keep || S.guest || !S.token;
  try {
    localStorage.setItem(KEY, JSON.stringify(stay ? S : pickS(k => DEV.includes(k))));
    stay ? sessionStorage.removeItem(KEY) : sessionStorage.setItem(KEY, JSON.stringify(pickS(k => !DEV.includes(k))));
  } catch (e) { toast('이 폰에 저장할 수 없습니다. 비공개 창인지 확인해 주세요.'); }
};
try {
  const old = JSON.parse(localStorage.getItem(KEY) || '{}');
  if (old.memo) { old.memos = { [old.data?.me.id || 'guest']: old.memo }; delete old.memo; }
  Object.assign(S, old, JSON.parse(sessionStorage.getItem(KEY) || '{}'));
  if (S.token && S.token.split('.').length !== 3) endSession();
  if (S.data) ['my', 'verses', 'posts', 'cheers'].forEach(k => { S.data[k] ||= []; });
} catch (e) { }
function endSession() {
  S.pend = S.data && Object.keys(S.q).length ? { name: S.data.me.name, q: S.q } : S.pend;
  opened = false; S.token = ''; S.data = null; S.reads = {}; S.q = {}; S.guest = false; S.seen = '';
}
const who = () => S.data?.me.id || 'guest', memo = () => S.memos[who()] || {};
const hc = location.hash.match(/c=([^&]+)/);
if (hc) { S.code = decodeURIComponent(hc[1]); save(); history.replaceState(null, '', location.pathname); }

/* ---------- 읽기표 ---------- */
const CH = []; BOOKS.forEach((b, i) => { for (let c = 1; c <= b[3]; c++) CH.push([i, c]); });
const START = []; DAYS.reduce((a, n, i) => (START[i] = a, a + n), 0);
const chapters = d => CH.slice(START[d], START[d] + DAYS[d]);
function groups(d) {
  const g = []; chapters(d).forEach(([b, c]) => { const l = g[g.length - 1]; l && l[0] === b ? l[2] = c : g.push([b, c, c]); }); return g;
}
const range = (a, b) => a === b ? a : a + '–' + b;
const unit = b => BOOKS[b][2] === 'psa' ? '편' : '장';
const label = d => groups(d).map(([b, x, y]) => `${BOOKS[b][0]} ${range(x, y)}${unit(b)}`).join(', ');
const short = d => groups(d).map(([b, x, y]) => BOOKS[b][1] + range(x, y)).join(' ');
const dateOf = d => new Date(2027, 0, 1 + d);
const dateText = d => { const t = dateOf(d); return `${t.getMonth() + 1}월 ${t.getDate()}일 ${WD[t.getDay()]}요일`; };
function today() {
  const t = new Date(), d = Math.round((Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) - Date.UTC(2027, 0, 1)) / 864e5);
  return Math.max(0, Math.min(N - 1, d));
}
const has = d => !!S.reads[d];
const count = () => Object.keys(S.reads).length;
const missed = () => { const r = []; for (let i = 0; i < today(); i++) if (!has(i)) r.push(i); return r; };
function streak() { let d = today(), n = 0; if (!has(d)) d--; while (d >= 0 && has(d)) { n++; d--; } return n; }
const pct = n => n >= N ? 100 : Math.floor(n / N * 100);

/* ---------- 서버 ---------- */
async function api(action, body = {}) {
  let r;
  try { r = await (await fetch(API, { method: 'POST', keepalive: document.hidden, credentials: 'omit', body: JSON.stringify({ action, token: S.token, ...body }) })).json(); }
  catch (e) { throw new Error('인터넷 연결을 확인해 주세요.'); }
  if (r.error) { if (r.logout && S.token) { endSession(); save(); close(); render(); } throw new Error(r.error); }
  return r;
}
function take(r) {
  if (r.token) { S.token = r.token; delete r.token; }
  if (!r.me) return;
  S.reads = {}; for (let i = 0; i < N; i++) if (r.me.reads[i] === '1') S.reads[i] = 1;
  for (const d in S.q) S.q[d] ? S.reads[d] = 1 : delete S.reads[d];
  if (S.guest && S.memos.guest) { S.memos[r.me.id] = { ...S.memos.guest, ...S.memos[r.me.id] }; delete S.memos.guest; }
  if (S.guest && S.bk.guest) { const o = S.bk[r.me.id] || {}; S.bk[r.me.id] = { last: S.bk.guest.last || o.last, ch: { ...S.bk.guest.ch, ...o.ch } }; delete S.bk.guest; }
  S.data = merge(S.data?.me.id === r.me.id ? S.data : null, r); S.guest = false; if (r.code) S.code = r.code; save();
}
/* 서버는 최근 기록만 보냄. 더 불러온 이전 글(k = 시트 줄 번호)은 이어 붙여 둠 */
let opened = false;
function merge(old, r) {
  const D = { ...r, my: old?.my || [], cheers: r.cheers, rev: null };
  if (old?.cheers) { const ids = new Set(r.cheers.map(c => c.id)); D.cheers = [...old.cheers.filter(c => !ids.has(c.id)), ...r.cheers].sort((a, b) => a.at < b.at ? -1 : 1).slice(-200); }
  if (r.pfrom) {
    if (opened && old?.pend >= r.pfrom - 1) { const k = {}; old.posts.forEach(p => { k[p.id] = p.k; }); D.posts = [...old.posts.filter(p => (p.re ? k[p.re] : p.k) < r.pfrom), ...r.posts]; D.pfrom = Math.min(old.pfrom, r.pfrom); }
    if (opened && old?.vend >= r.vfrom - 1) { D.verses = [...old.verses.filter(p => p.k < r.vfrom), ...r.verses]; D.vfrom = Math.min(old.vfrom, r.vfrom); } else if (old) opened = false;
    D.my = [...D.my.filter(p => p.k < r.vfrom), ...r.verses.filter(p => p.mine)];
  }
  if (r.added && !D.posts.some(p => p.id === r.added.id)) D.posts.push(r.added);
  delete D.added; return D;
}
async function openAll() {
  if (opened || !S.token) return;
  opened = true; const tk = S.token;
  try { const r = await api('all'); if (tk !== S.token || !S.data) return; S.data.my = [...r.my, ...S.data.my.filter(p => p.k > r.vend)]; S.data.cheers = r.cheers; save(); render(); } catch (e) { opened = false; }
}
let busy = false, again = false;
async function sync(quiet = true) {
  if (!API || !S.token) return;
  if (busy) { again = true; return; }
  busy = true;
  const sent = { ...S.q }, tk = S.token;
  try {
    const r = Object.keys(sent).length ? await api('read', { ops: sent, full: 1 }) : await api('sync', { rev: opened && S.data?.rev || '' });
    if (tk === S.token) { for (const d in sent) if (S.q[d] === sent[d]) delete S.q[d]; if (r.token && r.same) S.token = r.token; if (!r.same) { take(r); if (S.data) S.data.rev = r.rev || null; render(); } save(); openAll(); }
  } catch (e) { if (!quiet) toast(e.message); }
  busy = false;
  if (again) { again = false; sync(); }
  greet();
}
let timer;
function mark(d, on) {
  on ? S.reads[d] = 1 : delete S.reads[d];
  if (S.token) { S.q[d] = on ? 1 : 0; clearTimeout(timer); timer = setTimeout(sync, 900); }
  save(); render();
  if (on) toast(count() === N ? '2027년 1년 1독을 마치셨습니다. 축하드립니다.' : d === today() ? '오늘 말씀을 읽으셨습니다.' : `${dateText(d)} 말씀을 체크했습니다.`);
}

/* ---------- 성경 본문 ---------- */
const VERS = { krv: ['개역한글', '', '본문: 성경전서 개역한글판 (대한성서공회)'], kjv: ['KJV', 'kjv/', '본문: King James Version (1769)'] };
const TEXT = {}, asked = {}, ver = () => VERS[S.ver] ? S.ver : 'krv';
function book(b, z = 'krv') {
  const k = z + b;
  if (!TEXT[k] && !asked[k]) asked[k] = fetch(`bible/${VERS[z][1]}${BOOKS[b][2]}.json`).then(r => { if (!r.ok) throw 0; return r.json(); })
    .then(t => { TEXT[k] = t; if (P) fillPick(); else if (R || mode === 'verse') render(); }).catch(() => { delete asked[k]; if (P) { if (P.b === b) P.bad = true; fillPick(); } else if (R?.b === b) { R.bad = true; render(); } });
  return TEXT[k];
}
/* 이 폰에 남기는 읽은 장과 마지막으로 읽던 장 */
const mine = () => S.bk[who()] ||= { ch: {} };
const readCh = (b, c) => !!mine().ch[b + '.' + c] || has(dayOf(b, c));
const okVerse = p => BOOKS[p.b] && p.c >= 1 && p.c <= BOOKS[p.b][3] && p.v.length;
const spans = v => v.reduce((a, n) => { const l = a[a.length - 1]; l && l[1] === n - 1 ? l[1] = n : a.push([n, n]); return a; }, []).map(([x, y]) => range(x, y)).join(', ');
const ref = p => `${BOOKS[p.b][0]} ${p.c}:${spans(p.v)}`;
const myVerses = (b, c) => (S.data?.my || []).filter(p => p.b === b && p.c === c);
function dayOf(b, c) { const i = CH.findIndex(x => x[0] === b && x[1] === c); let d = 0; while (d < N - 1 && START[d + 1] <= i) d++; return d; }

/* ---------- 화면 ---------- */
let P = null, R = null, mode = 'post', cheerN = 5;
const HL = { y: '노랑', g: '초록', b: '파랑', p: '분홍', v: '보라' };
let tab = 'today', day = today(), month = new Date().getFullYear() === 2027 ? new Date().getMonth() : 0, find = '';
const TABS = [['today', '읽기', I.book], ['bible', '성경', I.bible], ['cal', '달력', I.cal], ['talk', '나눔', I.talk], ['people', '성도', I.people]];
const VERSES = [
  ['주의 말씀은 내 발에 등이요 내 길에 빛이니이다', '시편 119:105'],
  ['서로 돌아보아 사랑과 선행을 격려하며', '히브리서 10:24'],
  ['모든 성경은 하나님의 감동으로 된 것으로', '디모데후서 3:16']];

const newCheers = () => (S.data?.cheers || []).filter(c => c.at > S.seen);
function render() {
  document.documentElement.dataset.size = S.size;
  const inside = S.token || S.guest;
  $('#top').innerHTML = `<div><img src="emblem.png" alt=""><b>2027 성경읽기<small>세계로교회</small></b>${inside ? `<button class="me" data-a="me">${esc(S.data?.me.name || '내 설정')}</button>` : ''}</div>`;
  $('#tabs').hidden = !inside; $('#tabs').style.display = inside ? '' : 'none';
  $('#tabs').innerHTML = TABS.map(t => `<button data-a="tab" data-v="${t[0]}" ${(!R || R.home) && tab === t[0] ? 'aria-current="page"' : ''}>${t[2]}${t[1]}${t[0] === 'today' && newCheers().length ? '<i></i>' : ''}</button>`).join('');
  $('#main').innerHTML = inside && P ? vPick() : inside && R ? vReader() : inside ? { today: vToday, cal: vCal, talk: vTalk, people: vPeople }[tab]() : vWelcome();
  document.documentElement.style.setProperty('--th', $('#top').offsetHeight + 'px'); setTimeout(reached, 0);
}
const inApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const kakao = /KAKAOTALK/i.test(navigator.userAgent), ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function vWelcome() {
  return `<div class="welcome"><img src="emblem.png" alt="세계로교회"><h1>2027년 1년 1독</h1></div>
  ${API ? `<button class="btn" data-a="join">회원가입</button><button class="btn sub" data-a="login">로그인</button>${keepBox()}
  <p class="hint c" style="margin-top:1.4rem">회원가입 없이 체크만 해 볼 수도 있습니다.</p><button class="btn sub" data-a="guest">혼자 먼저 써 보기</button>`
    : '<button class="btn" data-a="guest">시작하기</button>'}
  <p class="creed">${VERSES[0][0]}<small>${VERSES[0][1]}</small></p>`;
}
const keepBox = () => `<label class="check keep"><input type="checkbox" data-c="keep" ${S.keep ? 'checked' : ''}><span>로그인 유지<small>켜면 이 폰에서 다시 로그인하지 않아도 됩니다. 내 폰에서만 켜 주세요.</small></span></label>`;
const chLinks = d => `<div class="chs">${chapters(d).map(([b, c]) => `<button data-a="read" data-b="${b}" data-n="${c}" ${readCh(b, c) ? `class="rd" aria-label="${BOOKS[b][0]} ${c}${unit(b)} 다 읽음"` : ''}>${readCh(b, c) ? I.check : ''}${BOOKS[b][1]} ${c}${unit(b)}</button>`).join('')}</div>`;
const readBtn = d => has(d) ? `<button class="btn ok" data-a="mark" data-d="${d}" data-on="0">${I.check}읽었습니다</button><p class="hint c">잘못 눌렀으면 한 번 더 누르면 취소됩니다.</p>`
  : `<button class="btn" data-a="mark" data-d="${d}" data-on="1">${d === today() ? '오늘 말씀 읽었어요' : '이날 말씀 읽었어요'}</button>`;
function dayCard(d) {
  return `<p class="passage">${label(d)}</p>${chLinks(d)}<p class="hint c" style="margin-bottom:1rem">장을 누르면 말씀이 열립니다.</p>${readBtn(d)}
  <button class="btn sub" data-a="memo" data-d="${d}">${memo()[d] ? '내 묵상 메모 보기' : '묵상 메모 쓰기'}</button>`;
}
const krnv = (b, c) => `target="_blank" rel="noopener noreferrer" href="https://www.bskorea.or.kr/bible/korbibReadpage.php?version=GAE&amp;book=${BOOKS[b][2]}&amp;chap=${c}"`;
/* 처음부터 끝까지 내리면 그 장을 읽은 것으로 표시 */
function reached() {
  if (!R || P || !$('.v')) return;
  if (scrollY < 120 && !R.jump) R.top = true;
  const k = R.b + '.' + R.c, end = $('#vend').getBoundingClientRect().top < innerHeight - $('#tabs').offsetHeight;
  if (!R.top || !end || mine().ch[k]) return;
  if (document.documentElement.scrollHeight - innerHeight < 250 && Date.now() - R.t < 4000) { setTimeout(reached, 4100); return; }
  mine().ch[k] = 1; save(); toast(`${BOOKS[R.b][0]} ${R.c}${unit(R.b)}을 다 읽으셨습니다.`);
}
addEventListener('scroll', () => { if (R?.jump && Date.now() - R.t > 1500) R.jump = false; reached(); if (P) spy(); }, { passive: true });

/* 본문 위치 고르기 */
const PARTS = [['율법서', 0, 5], ['역사서', 5, 17], ['시가서', 17, 22], ['대선지서', 22, 27], ['소선지서', 27, 39], ['복음서', 39, 43], ['역사서', 43, 44], ['바울서신', 44, 57], ['일반서신', 57, 65], ['예언서', 65, 66]];
function vPick() {
  return `<div class="ptop"><div class="psearch"><button data-a="back" aria-label="돌아가기">${I.left}</button><input id="pq" type="search" placeholder="책 이름 찾기" aria-label="책 이름 찾기" value="${esc(P.q)}" autocomplete="off"></div>
  <div class="pseg"><button data-a="psort" data-v="ot" aria-pressed="${P.sort === 'ot'}">구약·신약</button><button data-a="psort" data-v="ga" aria-pressed="${P.sort === 'ga'}">가나다순</button></div>
  <div class="ptabs" ${P.sort === 'ot' && !P.q ? '' : 'hidden'}><button class="ot" data-a="pjump" data-v="0">구약</button><button class="nt" data-a="pjump" data-v="39">신약</button></div></div><div id="plist2">${pickList()}</div>`;
}
function pickList() {
  const all = BOOKS.map((_, i) => i), cell = i => `<button class="pb ${i < 39 ? 'ot' : 'nt'} ${i === R.b ? 'cur' : ''}" id="pb${i}" data-a="pbook" data-b="${i}" aria-expanded="${P.b === i}"><i>${BOOKS[i][1]}</i><span>${BOOKS[i][0]}</span></button>${P.b === i ? tiles(i) : ''}`;
  if (P.q || P.sort === 'ga') {
    const l = all.filter(i => (BOOKS[i][0] + ' ' + BOOKS[i][1]).includes(P.q)); if (P.sort === 'ga') l.sort((a, b) => BOOKS[a][0].localeCompare(BOOKS[b][0], 'ko'));
    return l.length ? `<div class="pgrid">${l.map(cell).join('')}</div>` : '<p class="hint c" style="padding:2rem 0">찾는 책이 없습니다.</p>';
  }
  return PARTS.map(([t, a, z]) => `<h2 class="ph">${t}</h2><div class="pgrid">${all.slice(a, z).map(cell).join('')}</div>`).join('');
}
function tiles(b) {
  const u = unit(b);
  if (!P.c) return `<div class="ptiles" id="ptiles"><div class="pg">${Array.from({ length: BOOKS[b][3] }, (_, k) => k + 1).map(c => `<button data-a="pch" data-n="${c}" class="${b === R.b && c === R.c ? 'on' : readCh(b, c) ? 'rd' : ''}" aria-label="${c}${u}${readCh(b, c) ? ' 다 읽음' : ''}">${c}</button>`).join('')}</div></div>`;
  const t = book(b, ver());
  return `<div class="ptiles" id="ptiles"><div class="pgo"><b>${BOOKS[b][0]} ${P.c}${u}</b><button data-a="pch" data-n="0">다른 ${u} 고르기</button></div><button class="btn" data-a="pgo">처음부터 읽기</button><p class="hint">절을 누르면 그 절부터 보입니다.</p>
  ${t ? `<div class="pg">${t[P.c - 1].map((_, k) => `<button data-a="pgo" data-n="${k + 1}" aria-label="${k + 1}절">${k + 1}</button>`).join('')}</div>` : P.bad ? '<p class="hint">절 번호를 불러오지 못했습니다. 처음부터 읽기는 누를 수 있습니다.</p>' : wait()}</div>`;
}
function fillPick() { if (P && $('#plist2')) { $('#plist2').innerHTML = pickList(); spy(); } }
function spy() { const n = $('#pb39'), on = n && !P.q && P.sort === 'ot' && n.getBoundingClientRect().top < innerHeight * .55; document.querySelectorAll('.ptabs button').forEach((x, i) => x.classList.toggle('on', !!i === !!on)); }
function showTiles(el) { el?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
function turn(b, c, v) {
  R = { b, c, sel: new Set(), home: R?.home, t: Date.now(), top: !v, jump: !!v }; mine().last = [b, c]; save(); render(); scrollTo(0, 0);
  if (v) { const k = ver() + b, at = R, f = () => at === R && document.querySelector(`.v[data-n="${v}"]`)?.scrollIntoView({ block: 'center' }); TEXT[k] ? f() : Promise.resolve(asked[k]).then(f); }
}
function vReader() {
  const { b, c, sel } = R, t = book(b, ver()), my = myVerses(b, c), d = dayOf(b, c), list = chapters(d), i = list.findIndex(x => x[0] === b && x[1] === c), nx = list[i + 1];
  const hl = {}, note = {}; [...my].sort((x, y) => !!y.text - !!x.text).forEach(p => { p.v.forEach(n => { hl[n] = p.color || 'y'; }); if (p.text) note[p.v[p.v.length - 1]] = p.id; });
  const lit = my.some(p => !p.text && p.v.some(n => sel.has(n)));
  const at = CH.findIndex(x => x[0] === b && x[1] === c), go = (k, t) => CH[k] ? `<button class="btn sub" data-a="read" data-b="${CH[k][0]}" data-n="${CH[k][1]}">${t}</button>` : '<span></span>';
  return `<div class="rhead">${R.home ? '' : `<button class="bk" data-a="back" aria-label="돌아가기">${I.left}</button>`}<button class="loc" data-a="place" aria-label="본문 위치 고르기, 지금 ${BOOKS[b][0]} ${c}${unit(b)}"><h1>${BOOKS[b][0]} ${c}${unit(b)}</h1>${I.down}</button><button class="ver" data-a="vers" aria-label="번역본 고르기, 지금 ${VERS[ver()][0]}">${VERS[ver()][0]}</button></div>
  <p class="hint c">${S.token ? '구절을 누르면 하이라이트를 하거나 묵상을 적을 수 있습니다.' : '로그인하면 하이라이트와 묵상을 남길 수 있습니다.'}</p>
  <section class="card verses">${t ? t[c - 1].map((x, k) => { const n = k + 1; return `<button class="v ${hl[n] ? 'hl hc-' + (HL[hl[n]] ? hl[n] : 'y') : ''}" data-a="v" data-n="${n}" aria-pressed="${sel.has(n)}"><b>${n}</b><span>${esc(x)}</span></button>${note[n] ? `<button class="pill vnote" data-a="note" data-id="${esc(note[n])}">내 묵상 보기</button>` : ''}`; }).join('')
    : R.bad ? '<p class="c">말씀을 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.</p><button class="btn sub" data-a="again">다시 불러오기</button>' : wait()}<i id="vend"></i></section>
  <div class="rend">${R.home ? `<div class="two">${go(at - 1, '이전 장')}${go(at + 1, '다음 장')}</div>${!nx && d <= today() ? readBtn(d) : ''}` : nx ? `<button class="btn" data-a="read" data-b="${nx[0]}" data-n="${nx[1]}">다음 ${BOOKS[nx[0]][0]} ${nx[1]}${unit(nx[0])}</button>` : readBtn(d)}
  <a class="btn sub" ${krnv(b, c)}>개역개정으로 보기</a>
  <p class="hint c">${VERS[ver()][2]}</p></div>
  ${sel.size ? `<div class="vbar" role="group" aria-label="고른 구절"><p><b>${spans([...sel].sort((x, y) => x - y))}절</b><button data-a="unmark" ${lit ? '' : 'disabled'}>지우기</button><button data-a="vclear">선택 취소</button></p><div class="bs"><div class="pal">${Object.entries(HL).map(([k, t]) => `<button class="hc-${k}" data-a="mark1" data-k="${k}" aria-label="${t} 하이라이트"><i></i>${t}</button>`).join('')}</div><button class="memo" data-a="vmemo">묵상 쓰기</button></div></div>` : ''}`;
}
function vToday() {
  const t = today(), n = count(), m = missed().length, D = S.data, v = VERSES[day % 3], nc = newCheers();
  return `${D?.notice ? `<div class="card notice"><b>공지</b>${esc(D.notice)}</div>` : ''}
  ${nc.length ? `<div class="card" style="margin-bottom:.7rem"><b>새로 받은 격려 ${nc.length}개</b>${nc.slice(-3).reverse().map(c => `<div class="row"><div>${esc(c.text)}<small>${esc(c.name)} 성도 · ${ago(c.at)}</small></div></div>`).join('')}<button class="btn sub" data-a="seen">확인했습니다</button></div>` : ''}
  <section class="card"><div class="daynav"><button data-a="day" data-v="-1" aria-label="전날" ${day ? '' : 'disabled'}>${I.left}</button>
  <div>${dateText(day)}<small>${day === t ? '오늘의 말씀' : day < t ? '지난 말씀' : '앞으로 읽을 말씀'} · ${day + 1}일째</small></div>
  <button data-a="day" data-v="1" aria-label="다음 날" ${day < N - 1 ? '' : 'disabled'}>${I.right}</button></div>
  ${dayCard(day)}${day !== t ? '<button class="btn sub" data-a="day" data-v="0">오늘로 돌아가기</button>' : ''}</section>
  ${D?.todayCount ? `<p class="c" style="margin:1rem 0">오늘 성도 <b>${D.todayCount}명</b>이 함께 읽었습니다.</p>` : ''}
  <h2>나의 1년 1독</h2><section class="card"><div class="prog"><b>${pct(n)}%</b><span class="hint">365일 중 ${n}일</span></div>
  <div class="bar"><i style="width:${n / N * 100}%"></i></div>
  <div class="stats"><div><b>${n}일</b>읽은 날</div><div><b>${streak()}일</b>연속 읽기</div><button class="${m ? 'late' : ''}" data-a="missed"><b>${m}일</b><span>밀린 말씀</span></button></div></section>
  ${inApp() ? '' : '<button class="btn sub" style="margin-top:.8rem" data-a="install">홈 화면에 아이콘 만들기</button>'}
  <p class="creed">${v[0]}<small>${v[1]}</small></p>`;
}
function vCal() {
  const t = today(), first = new Date(2027, month, 1), len = new Date(2027, month + 1, 0).getDate();
  const base = Math.round((Date.UTC(2027, month, 1) - Date.UTC(2027, 0, 1)) / 864e5);
  let c = '', done = 0;
  for (let i = 0; i < first.getDay(); i++) c += '<i></i>';
  for (let i = 0; i < len; i++) {
    const d = base + i; if (has(d)) done++;
    c += `<button data-a="open" data-d="${d}" class="${has(d) ? 'on' : d < t ? 'miss' : ''} ${d === t ? 'now' : ''}" aria-label="${dateText(d)} ${label(d)} ${has(d) ? '읽음' : '안 읽음'}">${i + 1}<small>${short(d).split(' ')[0]}</small></button>`;
  }
  const got = {}, k = {}; for (const d in S.reads) chapters(+d).forEach(([b]) => got[b] = (got[b] || 0) + 1);
  const bk = (a, z) => `<div class="books">${BOOKS.slice(a, z).map((b, i) => { const g = got[a + i] || 0; return `<div class="${g === b[3] ? 'full' : ''}">${b[1]}<small>${g}/${b[3]}</small></div>`; }).join('')}</div>`;
  return `<div class="card"><div class="daynav"><button data-a="month" data-v="-1" aria-label="이전 달" ${month ? '' : 'disabled'}>${I.left}</button><div><b>2027년 ${month + 1}월</b><small>${len}일 중 ${done}일 읽음</small></div><button data-a="month" data-v="1" aria-label="다음 달" ${month < 11 ? '' : 'disabled'}>${I.right}</button></div>
  <div class="cal">${[...WD].map(w => `<span>${w}</span>`).join('')}${c}</div>
  <div class="legend"><span><i class="o"></i>읽음</span><span><i class="n"></i>오늘</span><span><i class="m"></i>밀린 날</span></div></div>
  <h2>구약 39권</h2>${bk(0, 39)}<h2>신약 27권</h2>${bk(39, 66)}`;
}
const gate = what => `<div class="card"><p>${API ? `회원가입을 하시면 ${what}` : '성도 나눔 기능은 준비 중입니다. 말씀 체크는 지금부터 쓰실 수 있고, 기록은 나중에 그대로 이어집니다.'}</p>
  ${API ? '<button class="btn" style="margin-top:1rem" data-a="join">회원가입</button><button class="btn sub" data-a="login">로그인</button><p class="hint">지금까지 체크한 기록은 그대로 이어집니다.</p>' : ''}</div>`;
const wait = () => '<p class="c hint" style="padding:2rem 0">불러오는 중입니다.</p>';
const KE = { amen: '🙏', thanks: '💛', cheer: '💪' };
const KN = { amen: '아멘', thanks: '감사해요', cheer: '응원해요' };
const react = (p, v, ks) => ks.map(k => `<button data-a="react" data-id="${esc(p.id)}" data-k="${k}" ${v ? 'data-w="1"' : ''} aria-pressed="${!!p.r[k][1]}"><span aria-hidden="true">${KE[k]}</span> ${KN[k]}${p.r[k][0] ? ' ' + p.r[k][0] : ''}</button>`).join('');
function verseCard(p) {
  const t = book(p.b)?.[p.c - 1];
  return `<article class="card post"><header><b>${esc(p.name)}</b><span class="tag">${ref(p)}</span><small>${ago(p.at)}</small></header>
  <button class="quote" data-a="read" data-b="${p.b}" data-n="${p.c}" data-v="${p.v[0]}" aria-label="${ref(p)} 본문 열기">${t ? `<span class="hc-${HL[p.color] ? p.color : 'y'}">${esc(p.v.map(n => t[n - 1] || '').join(' '))}</span>` : '말씀을 불러오는 중입니다.'}</button>${p.text ? `<p>${esc(p.text)}</p>` : ''}
  <div class="acts">${react(p, 1, Object.keys(KN))}${p.mine || S.data.me.admin ? `<button class="plain" data-a="del" data-id="${esc(p.id)}" data-w="1">삭제</button>` : ''}</div></article>`;
}
function vTalk() {
  if (!S.token) return gate('받은 은혜를 나누고 서로 응원할 수 있습니다.');
  const D = S.data; if (!D) return wait();
  const post = p => `<article class="post"><header><b>${esc(p.name)}</b>${p.day != null ? `<span class="tag">${label(p.day)}</span>` : ''}<small>${ago(p.at)}</small></header><p>${esc(p.text)}</p>
  <div class="acts">${react(p, 0, Object.keys(KN).filter(k => !p.re || k === 'amen'))}
  ${p.re ? '' : `<button class="plain" data-a="write" data-re="${p.id}">답글</button>`}${p.mine || D.me.admin ? `<button class="plain" data-a="del" data-id="${p.id}">삭제</button>` : ''}</div></article>`;
  const tops = D.posts.filter(p => !p.re).reverse();
  return `${D.notice ? `<div class="card notice"><b>공지</b>${esc(D.notice)}</div>` : ''}<div class="two"><button class="btn ${mode === 'post' ? '' : 'sub'}" data-a="write" data-go="1">받은 은혜 나누기</button><button class="btn ${mode === 'verse' ? '' : 'sub'}" data-a="verses" aria-pressed="${mode === 'verse'}">구절 나눔</button></div>
  ${mode === 'verse' ? vVerses(D) : tops.map(p => { const r = D.posts.filter(x => x.re === p.id); return `<div class="card">${post(p)}${r.length ? `<div class="replies">${r.map(post).join('')}</div>` : ''}</div>`; }).join('') || '<p class="c hint" style="padding:1.5rem 0">아직 올라온 나눔이 없습니다. 첫 나눔을 적어 주세요.</p>'}${mode === 'post' && D.pfrom > 2 ? '<button class="btn sub more" data-a="older">이전 나눔 더 보기</button>' : ''}`;
}
function vVerses(D) {
  const l = D.verses.filter(okVerse).reverse();
  return `<button class="btn sub pickv" data-a="pick">오늘 말씀에서 구절 고르기</button><p class="hint c">하이라이트한 구절과 묵상이 여기에 모이고, 가입한 성도가 함께 봅니다.</p>
  ${l.map(verseCard).join('') || '<p class="c hint" style="padding:1.5rem 0">아직 나눈 구절이 없습니다. 마음에 남은 구절을 골라 보세요.</p>'}${D.vfrom > 2 ? '<button class="btn sub more" data-a="older" data-w="1">이전 구절 더 보기</button>' : ''}`;
}
function vPeople() {
  if (!S.token) return gate('함께 읽는 성도를 보고 격려를 보낼 수 있습니다.');
  const D = S.data; if (!D) return wait();
  return `<section class="card"><div class="stats" style="margin:0"><div><b>${D.members.length}명</b>함께하는 성도</div><div><b>${D.todayCount}명</b>오늘 읽음</div><div><b>${D.total}일</b>함께 읽은 날</div></div></section>
  <button class="btn sub" style="margin-top:.7rem" data-a="share">성도 초대하기</button>
  <h2>받은 격려</h2><div class="card list">${[...D.cheers].reverse().slice(0, cheerN).map(c => `<div class="row"><div>${esc(c.text)}<small>${esc(c.name)} 성도 · ${ago(c.at)}</small></div>${c.from ? `<button class="pill" data-a="cheer" data-id="${c.from}">답하기</button>` : ''}</div>`).join('') + (S.hello[D.me.id] && D.cheers.length <= cheerN ? `<div class="row"><div>${HELLO.verse} (${HELLO.ref})<br>${HELLO.text}<small>세계로교회 · ${ago(S.hello[D.me.id])}</small></div></div>` : '') || '<p class="hint" style="padding:.8rem 0">아직 받은 격려가 없습니다. 먼저 한 분께 보내 보세요.</p>'}</div>${D.cheers.length > cheerN ? '<button class="btn sub more" data-a="cheerMore">지난 격려 더 보기</button>' : ''}
  <h2>함께 읽는 성도</h2><input id="find" type="search" placeholder="이름 찾기" aria-label="이름 찾기" value="${esc(find)}" style="margin:0 0 .7rem"><div class="card list" id="plist">${people()}</div>`;
}
function people() {
  const D = S.data;
  return D.members.filter(m => (m.name + m.group).includes(find)).sort((a, b) => (b.id === D.me.id) - (a.id === D.me.id) || a.name.localeCompare(b.name, 'ko')).map(m =>
    `<div class="row"><div><b>${esc(m.name)}</b>${m.group ? ` <span class="hint">${esc(m.group)}</span>` : ''}<small>${m.n == null ? '진도 비공개' : `${pct(m.n)}% · ${m.n}일 읽음${m.today ? ' · 오늘 읽음' : ''}`}</small></div>
    ${m.id === D.me.id ? '<span class="hint">나</span>' : `<button class="pill" data-a="cheer" data-id="${m.id}">격려</button>`}${D.me.admin && m.id !== D.me.id ? `<button class="pill" data-a="manage" data-id="${m.id}">관리</button>` : ''}</div>`).join('') || '<p class="hint" style="padding:.8rem 0">찾는 이름이 없습니다.</p>';
}
function ago(iso) {
  const t = new Date(iso), s = (Date.now() - t) / 1000;
  return s < 60 ? '방금' : s < 3600 ? Math.floor(s / 60) + '분 전' : s < 86400 ? Math.floor(s / 3600) + '시간 전' : `${t.getMonth() + 1}월 ${t.getDate()}일`;
}

/* ---------- 창 ---------- */
const dlg = $('#sheet');
function open(title, html) {
  dlg.innerHTML = `<div><div class="sh"><h2>${title}</h2><button class="x" data-a="close" aria-label="닫기">${I.x}</button></div>${html}</div>`;
  if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0;
}
const close = () => dlg.open && dlg.close();
let tt; function toast(m) { const e = $('#toast'); (dlg.open ? dlg : document.body).append(e); e.textContent = m; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 2800); }
dlg.addEventListener('close', () => document.body.append($('#toast')));
dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
const form = (id, body, btn) => `<form data-f="${id}">${body}<p class="err" role="alert"></p><button class="btn">${btn}</button></form>`;
const pinIn = (n, l, ac, z = 6) => `<label>${l}<input name="${n}" type="password" inputmode="numeric" pattern="[0-9]{4,${z}}" title="숫자 4자리에서 6자리" autocomplete="${ac}" required maxlength="${z}"></label>`;
const confirmBox = (t, msg, a, attrs, btn) => open(t, `<p style="margin-bottom:1rem">${msg}</p><button class="btn sub red" data-a="${a}" ${attrs}>${btn}</button><button class="btn sub" data-a="close">그만두기</button>`);

let prompt0 = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt0 = e; });
addEventListener('appinstalled', () => { prompt0 = null; toast('아이콘을 만들었습니다.'); });
const shareUrl = () => location.origin + location.pathname + (S.code ? '#c=' + encodeURIComponent(S.code) : '');
/* 새로 가입한 성도에게 자동으로 보이는 격려. 문구는 여기만 고치면 됨 */
const HELLO = {
  verse: '“하나님께 가까이 함이 내게 복이라!”', ref: '시편 73:28',
  text: '올 한 해도 하나님의 말씀을 가까이 하며 하나님의 사랑과 은혜, 하늘의 축복을 날마다 충만히 누리시기를 바랍니다.'
};
function hello() {
  S.hello[S.data.me.id] = new Date().toISOString(); save();
  open(`${esc(S.data.me.name)} 성도님, 환영합니다`, `<p class="creed">${HELLO.verse}<small>${HELLO.ref}</small></p><p style="margin:1rem 0 1.3rem">${HELLO.text}</p><button class="btn" data-a="close">말씀 읽기 시작하기</button>`);
}
/* 이 기능이 생기기 전에 가입한 성도에게도 앱을 열 때 한 번 보임(1월 16일까지). 말씀을 읽거나 글을 쓰는 중에는 띄우지 않음 */
const greet = () => { if (S.token && S.data && !S.hello[S.data.me.id] && Date.now() < Date.parse('2027-01-17T00:00:00+09:00') && !document.hidden && !dlg.open && !R && !P && !/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) hello(); };
const CHEERS = ['함께 읽어서 힘이 됩니다.', '오늘도 말씀으로 승리하세요.', '기도로 응원합니다.', '천천히 함께 가요.'];

const A = {
  close, tab: e => {
    leaveReader(); mode = 'post'; tab = e.v; day = today();
    if (tab === 'bible') { const [b, c] = mine().last || chapters(day)[0]; R = { home: true }; turn(b, c); } else { render(); scrollTo(0, 0); }
    if (tab !== 'cal') sync();
  },
  day: e => { day = e.v === '0' ? today() : Math.max(0, Math.min(N - 1, day + +e.v)); render(); },
  month: e => { month = Math.max(0, Math.min(11, month + +e.v)); render(); },
  open: e => open(dateText(+e.d), dayCard(+e.d)),
  mark: e => { const d = +e.d; mark(d, e.on === '1'); if (dlg.open) e.list ? A.missed() : A.open({ d }); },
  missed: () => {
    const m = missed();
    open('밀린 말씀', m.length ? `<p class="hint">하루치씩 천천히 따라오시면 됩니다. 날짜를 누르면 본문이 나옵니다.</p>${m.map(d => `<div class="row"><div><button data-a="open" data-d="${d}" style="text-align:left"><b>${label(d)}</b><small>${dateText(d)}</small></button></div><button class="pill" data-a="mark" data-d="${d}" data-on="1" data-list="1">읽었어요</button></div>`).join('')}` : '<p>밀린 말씀이 없습니다.</p>');
  },
  guest: () => { S.guest = true; save(); render(); },
  back: () => history.back(),
  again: () => { R.bad = false; render(); },
  read: e => { close(); if (!R) { backY = scrollY; history.pushState({ r: 1 }, ''); } turn(+e.b, +e.n, +e.v || 0); },
  place: () => { R.y = scrollY; R.jump = true; P = { b: R.b, c: 0, sort: 'ot', q: '' }; history.pushState({ p: 1 }, ''); render(); $('#pb' + R.b).scrollIntoView({ block: 'center' }); spy(); },
  psort: e => { P.sort = e.v; P.q = ''; render(); scrollTo(0, 0); spy(); },
  pjump: e => showTiles($(e.v === '0' ? '.ph' : '#pb39')),
  pbook: e => { const b = +e.b; P.b = P.b === b ? -1 : b; P.c = 0; P.bad = false; fillPick(); if (P.b === b) showTiles($('#pb' + b)); },
  pch: e => { P.c = +e.n; P.bad = false; fillPick(); showTiles($('#pb' + P.b)); },
  pgo: e => { const { b, c } = P; P = null; history.back(); turn(b, c, +e.n || 0); },
  vers: () => open('번역본', Object.entries(VERS).map(([k, v]) => `<button class="btn ${k === ver() ? '' : 'sub'}" data-a="verGo" data-k="${k}" aria-pressed="${k === ver()}">${k === 'kjv' ? 'KJV (영어)' : v[0]}</button>`).join('') + `<a class="btn sub" ${krnv(R.b, R.c)}>개역개정</a><p class="hint" style="margin-top:.8rem">개역개정은 저작권이 있어 대한성서공회 홈페이지에서 열립니다.</p>`),
  verGo: e => { const y = scrollY; S.ver = e.k; R.bad = false; save(); close(); render(); scrollTo(0, y); },
  v: e => {
    if (!S.token) return toast('로그인하면 하이라이트와 묵상을 남길 수 있습니다.');
    const n = +e.n; if (!R.sel.delete(n)) { if (R.sel.size >= 30) return toast('한 번에 30절까지 고를 수 있습니다.'); R.sel.add(n); } render();
  },
  vclear: () => { R.sel.clear(); render(); },
  cheerMore: () => { cheerN += 20; render(); },
  older: async e => {
    if (A.older.on) return; A.older.on = true; const D = S.data, v = !!e.w; toast('이전 글을 불러오는 중입니다.');
    try {
      const r = await api('older', { verse: v ? 1 : 0, before: v ? D.vfrom : D.pfrom }), X = S.data, k = v ? 'verses' : 'posts', has = new Set(X[k].map(p => p.id));
      X[k] = [...r[k].filter(p => !has.has(p.id)), ...X[k]]; X[v ? 'vfrom' : 'pfrom'] = r.from; render(); $('#toast').classList.remove('on');
    } catch (x) { toast(x.message); } finally { A.older.on = false; }
  },
  mark1: e => verseSend('mark', '', '', e.k).catch(() => { }),
  unmark: () => verseSend('unmark', '', '').catch(() => { }),
  vmemo: () => { const v = [...R.sel].sort((a, b) => a - b); open('구절 묵상', `<p class="tag">${ref({ b: R.b, c: R.c, v })}</p>` + form('verse', `<textarea name="text" aria-label="묵상" required maxlength="1000" placeholder="이 말씀에서 받은 은혜를 적어 보세요"></textarea><p class="hint">저장하면 구절 나눔에 올라가고, 가입한 성도가 함께 봅니다. 혼자 볼 메모는 읽기 화면의 묵상 메모에 적어 주세요.</p>`, '저장하기')); },
  note: e => { const p = S.data.my.find(x => x.id === e.id); if (p) open(ref(p), `<p class="full">${esc(p.text)}</p><button class="btn sub red" data-a="del" data-id="${esc(p.id)}" data-w="1">묵상 지우기</button>`); },
  verses: () => { mode = 'verse'; render(); },
  pick: () => { const [b, c] = chapters(today())[0]; A.read({ b, n: c }); },
  join: () => open('회원가입', form('join', `<label>이름 <small>(로그인할 때 쓰는 아이디입니다)</small><input name="name" required minlength="2" maxlength="12" autocomplete="username" placeholder="홍길동"></label>
    <p class="hint">띄어쓰기 없이 한글 이름 그대로 적어 주세요.</p>
    <label>구역이나 부서 <small>(안 적어도 됩니다)</small><input name="group" maxlength="20"></label>${pinIn('pin', '비밀번호 <small>(숫자 4~6자리)</small>', 'new-password')}${pinIn('pin2', '비밀번호 한 번 더', 'new-password')}
    ${S.code ? '' : '<label>참여 코드 <small>(교회에서 받은 코드)</small><input name="code" required maxlength="20" autocapitalize="characters" autocomplete="off"></label>'}
    ${keepBox()}<details><summary>개인정보 안내</summary>${PRIVACY}</details>
    <label class="check"><input type="checkbox" name="agree1" required><span>개인정보를 위 안내대로 쓰는 데 동의합니다.</span></label>
    <label class="check"><input type="checkbox" name="agree2" required><span>신앙에 관한 기록(읽기, 나눔, 묵상)을 위 안내대로 쓰는 데 동의합니다.</span></label>`, '회원가입')),
  login: () => open('로그인', form('login', `<label>이름<input name="name" required maxlength="12" autocomplete="username" placeholder="홍길동"></label>${pinIn('pin', '비밀번호', 'current-password', 12)}${keepBox()}`, '로그인') + '<p class="hint" style="margin-top:1rem">비밀번호를 잊으셨으면 교회 관리자에게 말씀해 주세요. 새로 정해 드립니다.</p>'),
  seen: () => { S.seen = S.data.cheers.reduce((a, c) => c.at > a ? c.at : a, S.seen); save(); render(); },
  memo: e => open('묵상 메모', `<p class="tag">${dateText(+e.d)} · ${label(+e.d)}</p>` + form('memo', `<input type="hidden" name="d" value="${e.d}"><textarea name="text" aria-label="묵상 메모" maxlength="5000" placeholder="마음에 남은 말씀을 적어 보세요">${esc(memo()[e.d])}</textarea><p class="hint" style="margin-top:.4rem">메모는 이 폰에만 저장되고 다른 사람에게 보이지 않습니다.</p>`, '저장하기') + (S.token ? `<button class="btn sub" data-a="memoShare" data-d="${e.d}">나눔에 올리기</button>` : '')),
  memoShare: e => { const t = dlg.querySelector('textarea').value; keepMemo(e.d, t); A.write({ d: e.d, t }); },
  write: e => {
    if (e.go) { mode = 'post'; render(); }
    const re = e.re && S.data.posts.find(p => p.id === e.re), d = e.d != null ? +e.d : today();
    open(re ? '답글 쓰기' : '받은 은혜 나누기', (re ? `<p class="hint">${esc(re.name)} 성도의 글: ${esc(re.text.slice(0, 60))}</p>` : '') + form('post', `<input type="hidden" name="re" value="${esc(e.re || '')}">
    ${re ? '' : `<input type="hidden" name="d" value="${d}"><p class="tag">${label(d)}</p>`}<textarea name="text" aria-label="내용" required maxlength="1000" placeholder="${re ? '따뜻한 한마디를 남겨 주세요' : '오늘 마음에 남은 말씀을 나눠 주세요'}">${esc(e.t)}</textarea>`, '올리기'));
  },
  react: async e => {
    const p = S.data[e.w ? 'verses' : 'posts'].find(x => x.id === e.id), r = p.r[e.k], on = r[1] ? 0 : 1;
    r[1] = on; r[0] += on ? 1 : -1; render();
    try { await api('react', { id: e.id, kind: e.k, on, verse: e.w ? 1 : 0 }); save(); } catch (x) { r[1] = on ? 0 : 1; r[0] += on ? -1 : 1; render(); toast(x.message); }
  },
  del: e => confirmBox('나눔 삭제', '이 글을 지울까요? 지우면 앱에서 다시 볼 수 없습니다.', 'delOk', `data-id="${e.id}" ${e.w ? 'data-w="1"' : ''}`, '지우기'),
  delOk: async e => {
    if (await run('remove', { id: e.id, verse: e.w ? 1 : 0 }, '글을 지웠습니다.')) { ['posts', 'verses', 'my'].forEach(k => { S.data[k] = S.data[k].filter(p => p.id !== e.id); }); save(); render(); }
  },
  cheer: e => {
    const m = S.data.members.find(x => x.id === e.id); if (!m) return;
    open(`${esc(m.name)} 성도에게`, CHEERS.map(c => `<button class="btn sub" data-a="cheerGo" data-id="${m.id}" data-t="${c}">${c}</button>`).join('') +
      form('cheer', `<input type="hidden" name="to" value="${m.id}"><label>직접 쓰기<input name="text" required maxlength="200"></label>`, '보내기'));
  },
  cheerGo: e => run('cheer', { to: e.id, text: e.t }, '격려를 보냈습니다.'),
  manage: e => {
    const m = S.data.members.find(x => x.id === e.id);
    open(`${esc(m.name)} 성도 관리`, form('reset', `<input type="hidden" name="id" value="${m.id}">${pinIn('pin', '새 비밀번호', 'off')}`, '비밀번호 새로 정하기') +
      `<div style="height:1rem"></div><button class="btn sub" data-a="role" data-id="${m.id}" data-on="${m.admin ? '' : 1}">${m.admin ? '관리자에서 빼기' : '관리자로 세우기'}</button><button class="btn sub red" data-a="kick" data-id="${m.id}">성도 명단에서 빼기</button>`);
  },
  role: e => run('role', { id: e.id, on: e.on ? 1 : 0 }, '바꾸었습니다.'),
  kick: e => confirmBox('명단에서 빼기', '이분의 읽기 기록, 나눔과 묵상 글, 로그인 정보가 지워지고 되돌릴 수 없습니다.', 'kickOk', `data-id="${e.id}"`, '명단에서 빼기'),
  kickOk: e => run('leave', { id: e.id }, '명단에서 뺐습니다.'),
  me: () => {
    const D = S.data;
    open('내 설정', `<label style="margin:0">글씨 크기</label><div class="seg" style="margin:.4rem 0 1rem">${['보통', '크게', '아주 크게'].map((t, i) => `<button class="pill" data-a="size" data-v="${i}" aria-pressed="${S.size === i}">${t}</button>`).join('')}</div>
    ${inApp() ? '' : '<button class="btn sub" data-a="install">홈 화면에 아이콘 만들기</button>'}<button class="btn sub" data-a="share">성도 초대하기</button>
    ${S.token && D ? form('profile', `<label>구역이나 부서<input name="group" maxlength="20" value="${esc(D.me.group)}"></label><label class="check"><input type="checkbox" name="share" ${D.me.share ? 'checked' : ''}>내 진도를 성도에게 보이기</label>`, '저장하기') +
      `${D.me.admin ? '<div style="height:.6rem"></div><button class="btn sub" data-a="notice">공지 쓰기</button><button class="btn sub" data-a="code">참여 코드 바꾸기</button>' : ''}<div style="height:.6rem"></div><button class="btn sub" data-a="pin">비밀번호 바꾸기</button><button class="btn sub" data-a="logout">로그아웃</button>${D.me.admin ? '' : '<button class="btn sub red" data-a="leave">탈퇴하기</button>'}`
      : API ? '<button class="btn" data-a="join">회원가입</button><button class="btn sub" data-a="login">로그인</button>' : ''}`);
  },
  size: e => { S.size = +e.v; save(); render(); A.me(); },
  notice: () => open('공지 쓰기', form('notice', `<textarea name="text" aria-label="공지" maxlength="500">${esc(S.data.notice)}</textarea><p class="hint">비워 두고 저장하면 공지가 내려갑니다.</p>`, '저장하기')),
  code: () => confirmBox('참여 코드 바꾸기', `지금 코드는 ${esc(S.data.code)}입니다. 바꾸면 전에 보낸 초대 링크로는 새로 가입할 수 없습니다. 이미 가입한 성도는 그대로 쓸 수 있습니다.`, 'codeOk', '', '새 코드로 바꾸기'),
  codeOk: () => run('code', {}, '바꾸었습니다. 성도 초대하기로 새 링크를 보내 주세요.'),
  pin: () => open('비밀번호 바꾸기', '<p class="hint">바꾸면 다른 폰이나 컴퓨터에서는 모두 로그아웃됩니다.</p>' + form('pin', pinIn('old', '지금 비밀번호', 'current-password', 12) + pinIn('pin', '새 비밀번호 <small>(숫자 4~6자리)</small>', 'new-password'), '바꾸기')),
  logout: () => confirmBox('로그아웃', Object.keys(S.q).length ? '아직 서버에 올리지 못한 체크가 있습니다. 인터넷에 연결한 뒤 로그아웃해 주세요. 그래도 로그아웃할까요?' : '묵상 메모는 이 폰에 남고, 다시 로그인하면 보입니다.', 'logoutOk', '', '로그아웃'),
  logoutOk: () => { clearTimeout(timer); endSession(); S.pend = null; save(); close(); leaveReader(); tab = 'today'; render(); },
  leave: () => confirmBox('탈퇴하기', '읽기 기록, 나눔과 묵상 글, 로그인 정보가 모두 지워지고 되돌릴 수 없습니다.', 'leaveOk', '', '탈퇴하기'),
  leaveOk: async () => { try { await api('leave'); A.logoutOk(); toast('탈퇴했습니다.'); } catch (e) { toast(e.message); } },
  share: async () => {
    const d = { title: '세계로교회 2027 성경읽기', text: '세계로교회 성도와 함께 2027년 1년 1독을 시작해요.', url: shareUrl() };
    if (navigator.share) { try { await navigator.share(d); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(d.url); toast('초대 링크를 복사했습니다.'); } catch (e) { open('성도 초대하기', `<p>아래 링크를 보내 주세요.</p><input readonly aria-label="초대 링크" value="${esc(d.url)}">`); }
  },
  install: async () => {
    if (kakao) return open('홈 화면에 아이콘 만들기', `<p style="margin-bottom:1rem">카카오톡 안에서는 아이콘을 만들 수 없습니다. 먼저 인터넷 앱으로 열어 주세요.</p><a class="btn" href="kakaotalk://web/openExternal?url=${encodeURIComponent(shareUrl())}">인터넷 앱으로 열기</a>`);
    if (prompt0) { const p = prompt0; prompt0 = null; close(); p.prompt(); return; }
    open('홈 화면에 아이콘 만들기', ios ? `<ol><li>사파리에서 이 화면을 엽니다.</li><li>화면 아래나 위의 <b>공유</b> 버튼(네모에서 화살표가 올라가는 모양)을 누릅니다. 보이지 않으면 <b>점 세 개</b>를 먼저 누릅니다.</li><li><b>홈 화면에 추가</b>를 누릅니다.</li><li>오른쪽 위 <b>추가</b>를 누르면 아이콘이 생깁니다.</li></ol><p class="hint">아이콘으로 처음 열면 한 번 더 로그인합니다. 그때 로그인 유지를 켜 주세요.</p>`
      : `<ol><li>크롬이나 삼성 인터넷에서 이 화면을 엽니다.</li><li>오른쪽 위(또는 아래)의 <b>메뉴</b>를 누릅니다.</li><li><b>홈 화면에 추가</b> 또는 <b>앱 설치</b>를 누릅니다.</li><li><b>추가</b>를 누르면 아이콘이 생깁니다.</li></ol>`);
  }
};
function keepMemo(d, t) { const m = S.memos[who()] ||= {}; t.trim() ? m[d] = t : delete m[d]; save(); render(); }
let backY = 0;
function leaveReader() { const n = (P ? 1 : 0) + (R && !R.home ? 1 : 0); P = R = null; if (n) history.go(-n); }
addEventListener('popstate', () => {
  const s = history.state || {};
  if (P && !s.p) { P = null; close(); render(); scrollTo(0, R?.y || 0); }
  else if (R && !R.home && !s.r && !s.p) { R = null; close(); if (tab === 'bible') return A.tab({ v: 'bible' }); render(); scrollTo(0, backY); }
});
const PRIVACY = `<ul><li><b>모으는 것</b> 이름, 구역이나 부서, 비밀번호(원래 숫자를 알아볼 수 없게 바꾼 값), 읽기 기록, 나눔과 격려 글, 하이라이트와 묵상</li><li><b>쓰는 곳</b> 세계로교회 성도가 함께 성경을 읽고 격려하는 데에만 씁니다.</li><li><b>보는 사람</b> 이름, 구역, 진도, 나눔, 하이라이트와 구절 묵상은 가입한 성도가 봅니다. 격려는 받은 분의 화면에만 나옵니다. 관리자는 운영에 필요할 때 저장된 기록을 볼 수 있습니다.</li><li><b>보관</b> 교회 관리자의 구글 시트(구글 서버, 해외일 수 있음)에 탈퇴할 때까지 보관합니다. 탈퇴하면 지웁니다.</li><li>동의하지 않으셔도 되며, 그때는 '혼자 먼저 써 보기'로 읽기 체크만 하실 수 있습니다. 만 14세 미만은 보호자가 함께 가입해 주세요.</li></ul>`;
let sending = 0;
async function verseSend(action, text, msg, color = 'y') {
  const { b, c } = R, v = [...R.sel].sort((x, y) => x - y), D = S.data, was = [D.verses, D.my]; if (!v.length) return;
  const zero = { amen: [0, 0], thanks: [0, 0], cheer: [0, 0] };
  const off = l => l.map(p => p.mine && !p.text && p.b === b && p.c === c && (action === 'unmark' || p.color !== color) ? { ...p, v: p.v.filter(n => !v.includes(n)) } : p).filter(p => p.v.length);
  if (!text) { D.verses = off(D.verses); D.my = off(D.my); }
  if (action === 'mark') { const p = { id: 'new' + Date.now(), k: 1e9, at: new Date().toISOString(), name: D.me.name, mine: true, b, c, v, text, color, r: zero }; D.verses = [...D.verses, p]; D.my = [...D.my, p]; }
  R.sel.clear(); render(); sending++;
  try { const r = await api(action, { b, c, v, text, color }); if (sending === 1) take(r); if (msg) toast(msg); }
  catch (e) { if (S.data === D) [D.verses, D.my] = was; toast(e.message); throw e; }
  finally { sending--; render(); }
}
async function run(action, body, msg) {
  if (run.on) return; run.on = true;
  try { const r = await api(action, body); take(r); close(); render(); toast(msg); openAll(); return true; }
  catch (e) { const el = dlg.querySelector('.err'); el && dlg.open ? el.textContent = e.message : toast(e.message); }
  finally { run.on = false; }
}
const F = {
  join: f => enter('join', f), login: f => enter('login', f),
  memo: f => { keepMemo(f.d, f.text); close(); toast('메모를 저장했습니다.'); },
  verse: async f => {
    const sel = [...R.sel], at = R;
    try { const w = verseSend('mark', f.text, '묵상을 저장했습니다.'); close(); await w; }
    catch (e) { if (R === at) { R.sel = new Set(sel); render(); A.vmemo(); dlg.querySelector('textarea').value = f.text; dlg.querySelector('.err').textContent = e.message; } }
  },
  post: f => run('post', { text: f.text, day: f.re ? '' : f.d, reply: f.re }, '올렸습니다.'),
  cheer: f => run('cheer', { to: f.to, text: f.text }, '격려를 보냈습니다.'),
  reset: f => run('resetPin', { id: f.id, pin: f.pin }, '새 비밀번호로 바꾸었습니다. 본인에게 알려 주세요.'),
  profile: f => run('profile', { group: f.group, share: f.share ? 1 : 0 }, '저장했습니다.'),
  notice: f => run('notice', { text: f.text }, '공지를 저장했습니다.'),
  pin: f => run('pin', { old: f.old, pin: f.pin }, '비밀번호를 바꾸었습니다.')
};
const easy = p => /^(\d)\1+$/.test(p) || /^(\d\d)\1+$/.test(p) || '01234567890'.includes(p) || '09876543210'.includes(p);
async function enter(action, f) {
  const err = m => { dlg.querySelector('.err').textContent = m; }, name = f.name.normalize('NFC').replace(/\s/g, '').toUpperCase();
  if (action === 'join') {
    if (!/^[가-힣]{2,10}[A-Z]?$/.test(name)) return err('이름은 한글로 적어 주세요. 예) 홍길동');
    if (f.pin !== f.pin2) return err('비밀번호 두 칸이 서로 다릅니다. 다시 적어 주세요.');
    if (easy(f.pin)) return err('1234나 0000처럼 쉬운 번호는 쓸 수 없습니다. 다른 번호로 정해 주세요.');
  }
  const ops = S.pend?.name === name ? { ...S.pend.q } : {}; if (S.guest) for (const d in S.reads) ops[d] = 1;
  const before = S.code;
  const ok = await run(action, { name, group: f.group, pin: f.pin, code: f.code || S.code, ops, keep: S.keep ? 1 : 0, agree: f.agree1 && f.agree2 ? 1 : 0 }, action === 'join' ? '가입되었습니다. 함께 읽어요.' : '반갑습니다.');
  if (S.token) { S.pend = null; save(); }
  if (ok && S.data) action === 'join' ? hello() : greet();
  if (action === 'join' && !S.token && before && /참여 코드/.test(dlg.querySelector('.err')?.textContent)) { S.code = ''; save(); A.join(); dlg.querySelector('.err').textContent = '참여 코드가 바뀌었습니다. 새 코드를 직접 적어 주세요.'; }
}
document.addEventListener('change', e => { if (e.target.dataset.c === 'keep') { S.keep = e.target.checked; save(); document.querySelectorAll('[data-c=keep]').forEach(x => { x.checked = S.keep; }); } });
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) A[b.dataset.a](b.dataset); });
document.addEventListener('submit', async e => {
  const f = e.target.dataset.f; if (!f) return; e.preventDefault();
  const b = e.target.querySelector('.btn'), t = b.textContent, er = e.target.querySelector('.err'); er.textContent = '';
  b.disabled = true; b.textContent = '잠시만 기다려 주세요';
  await F[f](Object.fromEntries(new FormData(e.target))); b.disabled = false; b.textContent = t;
});
document.addEventListener('input', e => { if (e.target.id === 'pq') { P.q = e.target.value.trim(); P.b = -1; P.c = 0; $('.ptabs').hidden = !!P.q || P.sort !== 'ot'; fillPick(); } if (e.target.id === 'find') { find = e.target.value.trim(); $('#plist').innerHTML = people(); } });

let lastDay = today();
function wake() { if (document.hidden) { if (Object.keys(S.q).length) sync(); return; } if (today() !== lastDay) { if (day === lastDay) day = today(); lastDay = today(); render(); } sync(); }
document.addEventListener('visibilitychange', wake); addEventListener('online', () => sync());
setInterval(() => { if (!document.hidden && !dlg.open && document.activeElement?.id !== 'find') wake(); }, 60000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
history.scrollRestoration = 'manual';
if (history.state) history.replaceState(null, '');
render(); sync();
setTimeout(() => [0, 1].forEach(k => today() + k < N && chapters(today() + k).forEach(([b]) => book(b))), 1500);
