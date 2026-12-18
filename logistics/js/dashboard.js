// 대시보드: 기간 선택·비교, 크로스 필터, 드릴다운, 범례 토글, 구간 확대, 크로스헤어, 왓이프
const D = { preset:30, from:null, to:null, compare:false, metric:"count", flt:{}, level:0, hidden:new Set(), zoom:null, fare:0, revive:0 };
const LEVELS = [["client","거래처"],["area","센터"],["driver","기사"]];
const WD = ["일","월","화","수","목","금","토"], WD_ORDER = ["월","화","수","목","금","토","일"];
const STATE_ORDER = ["배정","수락","운행중","완료","취소"];
const COLORS = ["#1b64da","#f59e0b","#10b981","#8b5cf6","#ef4444"], PREV = "__prev";
const ymd = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const shift = (s,n) => { const d = new Date(s+"T00:00:00"); d.setDate(d.getDate()+n); return ymd(d) };
const gap = (a,b) => Math.round((new Date(b+"T00:00:00") - new Date(a+"T00:00:00")) / 864e5);
const fareOf = j => j.state==="취소" ? 0 : +j.fare || 0;
const val = j => D.metric==="count" ? 1 : fareOf(j);
const dimVal = (j,k) => k==="state" ? j.state : k==="wd" ? WD[new Date(j.date+"T00:00:00").getDay()] : (j[k] || "미지정");
const fmtV = v => D.metric==="count" ? String(Math.round(v)) : v>=10000 ? (Math.round(v/1000)/10)+"만" : String(Math.round(v));
const pct = (a,b) => b ? Math.round((a-b)/b*100) : null;
function preset(p) {
  D.preset = p; D.zoom = null; const t = day(0);
  if (p==="this") { D.from = t.slice(0,8)+"01"; D.to = t }
  else if (p==="last") { const d = new Date(t+"T00:00:00"); D.from = ymd(new Date(d.getFullYear(), d.getMonth()-1, 1)); D.to = ymd(new Date(d.getFullYear(), d.getMonth(), 0)) }
  else { D.from = shift(t,1-p); D.to = t }
}
function pick(from,to,skip) {
  return Store.db.jobs.filter(j => j.date>=from && j.date<=to && Object.entries(D.flt).every(([k,v]) => k===skip || dimVal(j,k)===v));
}
function kpi(set) {
  const live = set.filter(j => j.state!=="취소"), done = set.filter(j => j.state==="완료");
  return { n:set.length, rate: live.length ? Math.round(done.length/live.length*100) : 0, fare:live.reduce((s,j)=>s+fareOf(j),0), cancel:set.length-live.length };
}
function rows(key, skip) {
  const m = new Map();
  pick(D.from,D.to,skip ?? key).forEach(j => { const k = dimVal(j,key); m.set(k,(m.get(k)||0)+val(j)) });
  if (D.flt[key] && !m.has(D.flt[key])) m.set(D.flt[key],0);
  const r = [...m];
  const order = key==="wd" ? WD_ORDER : key==="state" ? STATE_ORDER : null;
  return order ? r.sort((a,b) => order.indexOf(a[0]) - order.indexOf(b[0])) : r.sort((a,b) => b[1]-a[1]);
}
const bars = (key, r, drill) => {
  const mx = Math.max(1,...r.map(x => x[1])), sel = D.flt[key];
  return r.map(([k,v]) => `<button class="hb${sel===k?" on":""}${sel && sel!==k ? " off":""}" data-d="${drill?"drill":"flt"}" data-k="${key}" data-v="${esc(k)}"><span class="l">${esc(k)}</span><span class="t"><i style="width:${v/mx*100}%"></i></span><b>${fmtV(v)}</b></button>`).join("") || '<p class="mute">데이터가 없습니다.</p>';
};
const delta = (a,b,goodUp=true) => { const p = D.compare ? pct(a,b) : null; return p===null ? "" : `<small class="${(p>=0)===goodUp ? "up":"down"}">${p>=0?"▲":"▼"} ${Math.abs(p)}% <span class="mute">이전 기간 대비</span></small>` };
const nice = m => { if (m<=0) return 1; const p = 10**Math.floor(Math.log10(m)), r = m/p; return (r<=1?1:r<=2?2:r<=5?5:10)*p };

function drawDash() {
  const el = document.getElementById("dash"); if (!el) return;
  if (!D.from) preset(30);
  const days = gap(D.from,D.to)+1, cur = pick(D.from,D.to), prevFrom = shift(D.from,-days);
  const prev = D.compare ? pick(prevFrom, shift(D.from,-1)) : [];
  const a = kpi(cur), b = kpi(prev);
  const chips = Object.entries(D.flt).map(([k,v]) => `<button class="chip on" data-d="flt" data-k="${k}" data-v="${esc(v)}">${({client:"거래처",area:"센터",driver:"기사",state:"상태",wd:"요일"})[k]}: ${esc(v)} ✕</button>`).join("");
  const crumbs = ['전체',...LEVELS.slice(0,D.level).map(([k]) => D.flt[k])].map((t,i) => `<button class="link" data-d="crumb" data-i="${i}">${esc(t)}</button>`).join(" › ");
  const [lk,ll] = LEVELS[D.level];
  const base = cur.filter(j => j.state!=="취소"), cancelled = cur.length - base.length;
  const avg = base.filter(j => fareOf(j)>0).length ? base.reduce((s,j)=>s+fareOf(j),0) / base.filter(j => fareOf(j)>0).length : 0;
  const whatif = () => { const f = kpi(cur).fare; return { f, p:Math.round((f + cancelled*D.revive/100*avg) * (1+D.fare/100)) } };
  el.innerHTML = `
  <div class="card ctl">
    <div class="chips">${[[7,"7일"],[30,"30일"],[90,"90일"],["this","이번 달"],["last","지난 달"]].map(([v,t]) => `<button class="chip${D.preset===v?" on":""}" data-d="preset" data-v="${v}">${t}</button>`).join("")}</div>
    <div class="row2"><label>시작<input type="date" id="d-from" value="${D.from}"></label><label>종료<input type="date" id="d-to" value="${D.to}"></label></div>
    <div class="chips"><button class="chip${D.compare?" on":""}" data-d="compare">이전 기간과 비교</button><button class="chip${D.metric==="count"?" on":""}" data-d="metric" data-v="count">건수</button><button class="chip${D.metric==="fare"?" on":""}" data-d="metric" data-v="fare">운임</button>${chips}${chips ? '<button class="link" data-d="clear">필터 해제</button>' : ""}</div>
  </div>
  <div class="stats">
    <div class="card"><span class="mute">배차</span><strong>${a.n}건</strong>${delta(a.n,b.n)}</div>
    <div class="card"><span class="mute">완료율</span><strong>${a.rate}%</strong>${delta(a.rate,b.rate)}</div>
    <div class="card"><span class="mute">운임(취소 제외)</span><strong>${won(a.fare)}</strong>${delta(a.fare,b.fare)}</div>
    <div class="card"><span class="mute">취소</span><strong>${a.cancel}건</strong>${delta(a.cancel,b.cancel,false)}</div>
  </div>
  <section class="card"><div class="head2"><h2>추이</h2><span>${D.zoom ? '<button class="link" data-d="zoomapply">이 구간을 기간으로</button> <button class="link" data-d="zoomreset">확대 해제</button>' : '<span class="mute small">그래프를 끌어서 구간 확대</span>'}</span></div><div id="legend" class="chips"></div><div id="trend" class="trendwrap"></div></section>
  <section class="card"><h2>${crumbs}</h2><p class="mute small">${ll}별 · 막대를 누르면 아래로 내려가고 다른 그래프도 함께 걸러집니다</p>${bars(lk, rows(lk,lk), true)}</section>
  <div class="two"><section class="card"><h2>상태별</h2>${bars("state", rows("state"))}</section><section class="card"><h2>요일별</h2>${bars("wd", rows("wd"))}</section></div>
  <section class="card"><h2>왓이프 시뮬레이션</h2><p class="mute small">현재 조건의 기간·필터 기준이며 저장되지 않습니다.</p>
    <label>운임 단가 <b id="o-fare">${D.fare>0?"+":""}${D.fare}%</b><input type="range" id="d-fare" min="-20" max="30" step="1" value="${D.fare}"></label>
    <label>취소 ${cancelled}건 중 되살릴 비율 <b id="o-rev">${D.revive}%</b><input type="range" id="d-rev" min="0" max="100" step="5" value="${D.revive}"></label>
    <div class="sim"><span class="mute">현재</span><b>${won(whatif().f)}</b><span class="mute">예상</span><b id="o-res">${won(whatif().p)}</b><b id="o-diff"></b></div></section>`;
  const setDiff = () => { const w = whatif(); document.getElementById("o-res").textContent = won(w.p); const d = w.p-w.f, o = document.getElementById("o-diff"); o.textContent = (d>=0?"+":"")+won(d); o.className = d>=0 ? "up" : "down" };
  setDiff();
  if (!el.dataset.wired) {
    el.dataset.wired = "1";
    el.onclick = e => {
      const b = e.target.closest("[data-d]"); if (!b) return;
      const { d, k, v, i } = b.dataset;
      if (d==="preset") preset(isNaN(+v) ? v : +v);
      else if (d==="compare") D.compare = !D.compare;
      else if (d==="metric") D.metric = v;
      else if (d==="flt") { if (D.flt[k]===v) { delete D.flt[k]; const ix = LEVELS.findIndex(x => x[0]===k); if (ix>=0 && ix<D.level) { D.level = ix; LEVELS.slice(ix).forEach(([key]) => delete D.flt[key]) } } else D.flt[k] = v }
      else if (d==="drill") { const lv = LEVELS.findIndex(x => x[0]===k); if (D.flt[k]===v) delete D.flt[k]; else { D.flt[k] = v; D.level = Math.min(lv+1, 2) } }
      else if (d==="crumb") { LEVELS.slice(+i).forEach(([key]) => delete D.flt[key]); D.level = +i }
      else if (d==="clear") { D.flt = {}; D.level = 0 }
      else if (d==="leg") { D.hidden.has(v) ? D.hidden.delete(v) : D.hidden.add(v) }
      else if (d==="zoomreset") D.zoom = null;
      else if (d==="zoomapply") { const s = D.zoom.size, f = D.from; D.from = shift(f, D.zoom[0]*s); D.to = shift(f, D.zoom[1]*s + s-1 > gap(f,D.to) ? gap(f,D.to) : D.zoom[1]*s + s-1); D.preset = "custom"; D.zoom = null }
      drawDash();
    };
    el.onchange = e => {
      if (e.target.id==="d-from" || e.target.id==="d-to") {
        let f = document.getElementById("d-from").value, t = document.getElementById("d-to").value;
        if (!f || !t) return; if (f>t) [f,t] = [t,f];
        if (gap(f,t) > 400) f = shift(t,-400);
        D.from = f; D.to = t; D.preset = "custom"; D.zoom = null; drawDash();
      }
    };
    el.oninput = e => {
      if (e.target.id==="d-fare") { D.fare = +e.target.value; document.getElementById("o-fare").textContent = (D.fare>0?"+":"")+D.fare+"%" }
      else if (e.target.id==="d-rev") { D.revive = +e.target.value; document.getElementById("o-rev").textContent = D.revive+"%" }
      else return;
      el.querySelector(".sim")._upd?.();
    };
  }
  el.querySelector(".sim")._upd = setDiff;
  drawTrend(cur, prev, days, prevFrom);
}

function drawTrend(cur, prev, days, prevFrom) {
  const box = document.getElementById("trend"), lg = document.getElementById("legend");
  const size = days>92 ? 7 : 1, n = Math.ceil(days/size);
  const names = [...new Set(Store.db.jobs.map(j => j.client))];
  const sum = (set,from) => { const m = {}; names.forEach(c => m[c] = Array(n).fill(0)); set.forEach(j => { const i = Math.floor(gap(from,j.date)/size); if (i>=0 && i<n) m[j.client][i] += val(j) }); return m };
  const series = sum(cur,D.from), pm = sum(prev,prevFrom), vis = names.filter(c => !D.hidden.has(c));
  const total = (m,i) => vis.reduce((s,c) => s + m[c][i], 0);
  const prevOn = D.compare && !D.hidden.has(PREV);
  const [z0,z1] = D.zoom || [0,n-1]; if (D.zoom) D.zoom.size = size;
  const W = Math.max(280, box.clientWidth), H = 230, ml = 40, mr = 10, mt = 10, mb = 26, cnt = z1-z0;
  const all = []; for (let i=z0;i<=z1;i++) { vis.forEach(c => all.push(series[c][i])); if (prevOn) all.push(total(pm,i)) }
  const mx = nice(Math.max(0,...all)), steps = D.metric==="count" && mx<4 ? mx : 4;
  const X = i => ml + (cnt ? (i-z0)/cnt : .5) * (W-ml-mr), Y = v => mt + (1 - v/mx) * (H-mt-mb);
  const line = (arr,color,dash) => `<polyline fill="none" stroke="${color}" stroke-width="2.2" ${dash?'stroke-dasharray="5 4"':""} stroke-linejoin="round" points="${arr.map((v,k) => `${X(z0+k).toFixed(1)},${Y(v).toFixed(1)}`).join(" ")}"/>`;
  const grid = Array.from({length:steps+1}, (_,t) => { const v = mx*t/steps; return `<line x1="${ml}" x2="${W-mr}" y1="${Y(v)}" y2="${Y(v)}" stroke="#eef0f3"/><text x="${ml-6}" y="${Y(v)+4}" text-anchor="end" font-size="11" fill="#6b7684">${fmtV(v)}</text>` }).join("");
  const tickN = Math.min(6, cnt+1), ticks = Array.from({length:tickN}, (_,t) => Math.round(z0 + (cnt ? cnt*t/(tickN-1) : 0)));
  const xl = ticks.map(i => `<text x="${X(i)}" y="${H-6}" text-anchor="middle" font-size="11" fill="#6b7684">${shift(D.from,i*size).slice(5)}</text>`).join("");
  const paths = vis.map(c => line(series[c].slice(z0,z1+1), COLORS[names.indexOf(c)%5])).join("") + (prevOn ? line(Array.from({length:cnt+1}, (_,k) => total(pm,z0+k)), "#8b95a1", true) : "");
  const empty = !all.some(v => v>0);
  lg.innerHTML = names.map(c => `<button class="chip lg${D.hidden.has(c)?"":" on"}" data-d="leg" data-v="${esc(c)}"><i style="background:${COLORS[names.indexOf(c)%5]}"></i>${esc(c)}</button>`).join("") + (D.compare ? `<button class="chip lg${prevOn?" on":""}" data-d="leg" data-v="${PREV}"><i style="background:#8b95a1"></i>이전 기간</button>` : "");
  box.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="기간별 추이 그래프">${grid}${xl}${paths}<line class="xh" y1="${mt}" y2="${H-mb}" stroke="#191f28" stroke-opacity=".4" visibility="hidden"/><rect class="sel" y="${mt}" height="${H-mt-mb}" fill="#1b64da" fill-opacity=".12" visibility="hidden"/><rect class="hit" x="${ml}" y="0" width="${W-ml-mr}" height="${H}" fill="transparent" style="touch-action:pan-y"/></svg><div class="tip" hidden></div>${empty ? '<p class="mute center">해당 기간에 데이터가 없습니다.</p>' : ""}`;
  const svg = box.querySelector("svg"), hit = svg.querySelector(".hit"), xh = svg.querySelector(".xh"), sel = svg.querySelector(".sel"), tip = box.querySelector(".tip");
  const px = e => e.clientX - svg.getBoundingClientRect().left;
  const idx = x => Math.max(z0, Math.min(z1, Math.round(z0 + (x-ml)/(W-ml-mr)*cnt)));
  let drag = null;
  const label = i => size>1 ? `${shift(D.from,i*size)} ~ ${shift(D.from,Math.min(days-1,i*size+size-1))}` : shift(D.from,i);
  hit.onpointerdown = e => { hit.setPointerCapture(e.pointerId); drag = px(e) };
  hit.onpointermove = e => {
    const x = px(e), i = idx(x), xx = X(i);
    xh.setAttribute("x1",xx); xh.setAttribute("x2",xx); xh.setAttribute("visibility","visible");
    tip.hidden = false;
    tip.innerHTML = `<b>${label(i)}</b>` + vis.map(c => `<div><i style="background:${COLORS[names.indexOf(c)%5]}"></i>${esc(c)} ${fmtV(series[c][i])}</div>`).join("") + (vis.length>1 ? `<div>합계 ${fmtV(total(series,i))}</div>` : "") + (prevOn ? `<div class="mute">이전 기간 ${fmtV(total(pm,i))}</div>` : "");
    tip.style.left = Math.min(Math.max(xx - tip.offsetWidth/2, 0), W - tip.offsetWidth) + "px";
    if (drag!==null) { sel.setAttribute("x",Math.min(drag,x)); sel.setAttribute("width",Math.abs(x-drag)); sel.setAttribute("visibility","visible") }
  };
  hit.onpointerup = e => {
    const x = px(e); sel.setAttribute("visibility","hidden");
    if (drag!==null && Math.abs(x-drag)>12) { const a = idx(Math.min(x,drag)), b = idx(Math.max(x,drag)); if (b>a) { D.zoom = [a,b]; drag = null; return drawDash() } }
    drag = null;
  };
  hit.onpointerleave = () => { if (drag===null) { xh.setAttribute("visibility","hidden"); tip.hidden = true } };
}

const _dash = PAGES.대시보드, _render = render;
PAGES.대시보드 = () => { const o = _dash(), i = o.indexOf("<section"); return o.slice(0,i) + '<div id="dash"></div>' + o.slice(i) };
render = function (msg) { _render(msg); if (S && S.page==="대시보드") drawDash() };
let _rz; addEventListener("resize", () => { clearTimeout(_rz); _rz = setTimeout(() => { if (S && S.page==="대시보드") drawDash() }, 200) });
