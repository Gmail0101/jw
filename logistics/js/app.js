const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const opts = (a,sel) => a.map(v => `<option${v===sel?" selected":""}>${v}</option>`).join("");
const find = (k,id) => Store.db[k].find(x => x.id == id);
const dname = v => esc(v || "미지정");
const won = n => n===null || n==="" || n===undefined ? "운임 미정" : Number(n).toLocaleString("ko-KR") + "원";
const STEPS = ["배정","수락","운행중","완료"];
const autoOn = () => get("localStorage","jwauto")!=="0";
const locked = j => j.state==="완료" && !isTop();
function toast(m) {
  document.querySelector(".toast")?.remove();
  const t = document.createElement("div"); t.className = "toast"; t.setAttribute("role","status"); t.textContent = m;
  document.body.append(t); setTimeout(() => t.remove(), 4500);
}
const GROUPS = [["운영",["대시보드","타임라인","배차관리"]],["관리",["회원관리","차량관리","정산"]],["확인",["알림","통계"]],["관리자",["변경이력","휴지통","백업"]]];
let pending = 0, timer;
function loading(on) {
  pending = Math.max(0, pending + (on?1:-1));
  clearTimeout(timer);
  if (!pending) return document.querySelector(".loading")?.remove();
  timer = setTimeout(() => { if (pending && !document.querySelector(".loading")) document.body.insertAdjacentHTML("beforeend",'<div class="loading" role="status"><i></i>처리 중입니다</div>') }, 150);
}
function ask(title,text,yes) {
  return new Promise(done => {
    const v = document.createElement("div"); v.className = "back ask";
    v.innerHTML = `<div class="sheet" role="alertdialog" aria-label="${title}"><h2>${title}</h2><p>${text}</p><div class="actions"><button class="s" data-no>취소</button><button data-yes>${yes}</button></div></div>`;
    v.onclick = e => { const b = e.target.closest("button"); if (!b) return; e.stopPropagation(); v.remove(); done(b.hasAttribute("data-yes")) };
    document.body.append(v); v.querySelector("[data-yes]").focus();
  });
}
const about = j => `${esc(j.date)} ${hm(j.stime)}~${hm(j.etime)} · ${j.area} · ${dname(j.driver)}`;
let asking = false;
const skipped = new Set();
// 수락한 배차만 자동 진행. 완료는 확인 후 처리
async function auto() {
  if (!canWrite() || !autoOn() || asking) return 0;
  const now = new Date().toTimeString().slice(0,5), started = [], ended = [];
  for (const j of Store.db.jobs) {
    if (j.manual || !["수락","운행중"].includes(j.state) || j.date>day(0)) continue;
    if (j.date<day(0) || hm(j.etime)<=now) { if (!skipped.has(j.id)) ended.push(j) }
    else if (j.state==="수락" && hm(j.stime)<=now) { j.state = "운행중"; started.push(j) }
  }
  for (const j of started) await save("jobs",j);
  if (!ended.length) return started.length;
  asking = true;
  const ok = await ask("완료 처리할까요?", `종료 시간이 지난 배차 ${ended.length}건<br>${ended.slice(0,5).map(about).join("<br>")}${ended.length>5?"<br>…":""}`, `${ended.length}건 완료`);
  asking = false;
  if (!ok) { ended.forEach(j => skipped.add(j.id)); return started.length }
  const ids = ended.map(j=>j.id);
  for (const id of ids) { const j = find("jobs",id); if (j) { j.state = "완료"; await save("jobs",j) } }
  return 1;
}
// 동명이인은 연락처 뒤 4자리를 붙여 구별
const base = n => n.replace(/\(\d{4}\)$/,"").trim();
const tail = p => String(p).replace(/\D/g,"").slice(-4);
function rename(type,before,after) {
  if (before===after) return;
  if (type==="drivers") Store.db.cars.filter(c=>c.driver===before).forEach(c => c.driver = after);
  Store.db.jobs.forEach(j => { const f = type==="drivers" ? "driver" : "car"; if (j[f]===before) j[f] = after });
}
const overlap = x => x.state!=="취소" && Store.db.jobs.some(j => j.id!==x.id && j.date===x.date && j.state!=="취소" && (j.car===x.car||j.driver===x.driver) && hm(x.stime)<hm(j.etime) && hm(j.stime)<hm(x.etime));
const suggest = () => `<datalist id="dl-car">${Store.db.cars.map(c=>`<option value="${esc(c.no)}">${c.ton}</option>`).join("")}</datalist><datalist id="dl-drv">${Store.db.drivers.map(d=>`<option value="${esc(d.name)}">`).join("")}</datalist>`;
const who = (car,drv) => `<label>차량번호<input name="car" list="dl-car" value="${esc(car)}" required></label><label>기사 이름<input name="driver" list="dl-drv" value="${esc(drv)}" required></label>`;
const hm = t => String(t).slice(0,5);
const card = (t,b) => `<section class="card"><h2>${t}</h2>${b}</section>`;
const btn = (t,a,k,id) => `<button class="s" data-a="${a}" data-k="${k}" data-id="${id}">${t}</button>`;
const tag = s => `<span class="tag ${TONE[s]||""}">${s}</span>`;
const NEXT = { "배정":"수락", "수락":"운행중", "운행중":"완료" };
let S, main;
const busy = x => Store.db.jobs.some(j => j.date===x.date && j.state!=="취소" && (j.car===x.car||j.driver===x.driver) && hm(x.stime)<hm(j.etime) && hm(j.stime)<hm(x.etime));
const jobList = () => [...Store.db.jobs].filter(j => S.jf==="전체" || (j.date===day(0) && j.state!=="취소" && (S.jf==="오늘"||j.state===S.jf))).filter(j => !S.jq || [j.client,j.area,j.car,j.driver].join(" ").toLowerCase().includes(S.jq.trim().toLowerCase())).sort((a,b)=>b.date.localeCompare(a.date));
const dl = window.claude?.use ? window.claude.use("downloads") : null;
async function csv(name,rows) {
  const cell = v => { let t = String(v ?? ""); if (/^[=+\-@]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g,'""') + '"' };
  const data = new Blob(["\ufeff" + rows.map(r=>r.map(cell).join(",")).join("\r\n")], { type:"text/csv" });
  return saveFile(name + "_" + day(0) + ".csv", data);
}
async function saveFile(filename, data) {
  if (dl) {
    try { const d = await dl; if (d) return await d.save({ filename, data }) }
    catch (e) { if (e.code !== "declined") main.querySelector(".err").textContent = "내려받지 못했습니다. PC 브라우저에서 다시 시도해 주세요."; return }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(data); a.download = filename; a.click();
}
const settle = () => { const by = {}; Store.db.jobs.filter(j => j.state==="완료" && j.date.startsWith(day(0).slice(0,7))).forEach(j => { const v = by[j.driver] ??= [0,0]; v[0]++; v[1] += +j.fare }); return Object.entries(by) };
async function copyYesterday() {
  const src = Store.db.jobs.filter(j => j.date===day(-1) && j.state!=="취소"), add = [];
  src.forEach((j,i) => {
    const x = { ...j, id:Date.now()+i, date:day(0), state:"배정", manual:false, photo:null };
    if (Store.db.cars.find(c=>c.no===j.car)?.state==="정비중" || Store.db.drivers.find(d=>d.name===j.driver)?.state==="정지" || busy(x)) return;
    Store.db.jobs.push(x); add.push(x);
  });
  S.jf = "전체"; render(`어제 배차 ${add.length}건 복사, ${src.length-add.length}건 제외(중복 또는 운행 불가)`);
  for (const x of add) await save("jobs",x);
}
const TONE = { "운행가능":"ok","활동":"ok","정비중":"bad","정지":"bad","취소":"bad","배정":"wait","승인대기":"wait","수락":"go","운행중":"go" };
const NEXTLABEL = { "배정":"수락 처리", "수락":"운행 시작", "운행중":"완료 처리" };
const inShop = j => !["완료","취소"].includes(j.state) && Store.db.cars.some(c=>c.no===j.car && c.state==="정비중");
const field = (l,v) => `<span><small>${l}</small>${v}</span>`;
const act = (k,id,extra="") => canWrite() ? `<div class="group end">${extra}${btn("수정","edit",k,id)}<button class="s danger" data-a="del" data-k="${k}" data-id="${id}">삭제</button></div>` : "";
const jobRow = j => `<article class="item"><div class="title">${tag(j.state)}<b>${j.client} · ${j.area}</b></div>${inShop(j)?'<p class="warn">⚠ 정비중인 차량입니다</p>':""}
<div class="fields">${field("시간",hm(j.stime)+" ~ "+hm(j.etime))}${field("기사",dname(j.driver))}${field("차량",esc(j.car))}${field("운임",won(j.fare))}</div>
<div class="group"><small class="mute">인수증</small>${canWrite() && j.state!=="취소" && !(locked(j) && j.photo) ? `<label class="s file">📷 ${j.photo?"다시 등록":"등록"}<input type="file" accept="image/*" data-photo="${j.id}"></label>` : ""}${j.photo ? btn("보기","photo","jobs",j.id)+btn("저장","dlphoto","jobs",j.id) : '<span class="mute">없음</span>'}</div>
<div class="foot">${locked(j) ? '<small class="mute">🔒 완료된 배차는 최고관리자만 수정할 수 있습니다</small>' : canWrite() ? `<div class="steps">${STEPS.map(s=>`<button data-a="step" data-k="jobs" data-id="${j.id}" data-v="${s}"${j.state===s?' aria-current="step"':""}>${s}</button>`).join("")}</div>` : ""}${locked(j) ? "" : act("jobs",j.id, j.state==="취소" ? btn("취소 해제","step","jobs",j.id) : btn("배차 취소","cancel","jobs",j.id))}</div></article>`;
const byDay = list => [...new Set(list.map(j=>j.date))].map(d => `<h3>${d===day(0)?"오늘 · ":""}${d}</h3>` + list.filter(j=>j.date===d).sort((a,b)=>a.stime.localeCompare(b.stime)).map(jobRow).join("")).join("");
function jobPage() {
  const all = jobList(), pages = Math.max(1, Math.ceil(all.length/20)); S.jn = Math.min(S.jn||1, pages);
  if (!all.length) return "";
  return byDay(all.slice((S.jn-1)*20, S.jn*20)) + `<div class="pager"><button data-jn="${S.jn-1}" ${S.jn===1?"disabled":""}>이전</button><button aria-current="page" disabled>${S.jn} / ${pages}</button><button data-jn="${S.jn+1}" ${S.jn===pages?"disabled":""}>다음</button></div>`;
}
const fold = (title,body) => `<details class="card"><summary>+ ${title}</summary>${body}</details>`;
// 수정 팝업: 현재 정보를 보여주고 아래에서 고칩니다
function sheet() {
  const root = document.querySelector(".shell");
  root.querySelector(".back")?.remove();
  const x = S.edit && canWrite() && find(S.edit.k,S.edit.id);
  if (x && S.edit.k==="jobs" && locked(x)) { S.edit = null; return }
  if (!x) { S.edit = null; return }
  const k = S.edit.k;
  const input = (l,n,v,type="text",more="required") => `<label>${l}<input name="${n}" type="${type}" value="${esc(v)}" ${more}></label>`;
  const select = (l,n,list,v) => `<label>${l}<select name="${n}">${opts(list,v)}</select></label>`;
  let title, info, form;
  if (k==="jobs") {
    title = "배차 수정";
    info = [["거래처",x.client+" · "+x.area],["일시",x.date+" "+hm(x.stime)+"~"+hm(x.etime)],["기사",dname(x.driver)],["차량",esc(x.car)],["운임",won(x.fare)],["상태",x.state]];
    form = `<div class="wide">${input("운행일","date",x.date,"date")}</div>` + input("시작","stime",hm(x.stime),"time") + input("종료","etime",hm(x.etime),"time") + select("거래처","client",Object.keys(CLIENTS),x.client) + select("센터","area",CLIENTS[x.client].areas,x.area) + input("차량번호","car",x.car,"text",'required list="dl-car"') + input("기사 이름","driver",x.driver,"text",'required list="dl-drv"') + input("운임(선택)","fare",x.fare ?? "","number",'min="0"') + select("상태","state",[...STEPS,"취소"],x.state);
  } else if (k==="drivers") {
    title = "회원 수정";
    info = [["이름",esc(x.name)],["연락처",esc(x.phone)],["지역",x.area],["상태",x.state]];
    form = input("이름","name",x.name) + input("연락처","phone",x.phone,"tel") + select("지역","area",AREAS,x.area) + select("상태","state",["활동","승인대기","정지"],x.state);
  } else {
    title = "차량 수정";
    info = [["차량번호",esc(x.no)],["톤수",x.ton],["유형",x.type],["담당 기사",dname(x.driver)],["보험 만료",x.due],["상태",x.state]];
    form = input("차량번호","no",x.no) + select("톤수","ton",TONS,x.ton) + select("유형","type",["냉장","냉동","상온"],x.type) + input("담당 기사","driver",x.driver ?? "","text",'list="dl-drv"') + input("보험 만료일","due",x.due,"date") + select("상태","state",["운행가능","정비중"],x.state);
  }
  root.insertAdjacentHTML("beforeend", `<div class="back"><div class="sheet" role="dialog" aria-modal="true" aria-label="${title}"><div class="head"><b>${title}</b><button class="s" data-a="stop" aria-label="닫기">✕</button></div><h4>현재 정보</h4><div class="fields box">${info.map(([l,v])=>field(l,v)).join("")}</div><h4>변경할 내용</h4><form class="grid" data-f="edit">${form}<div class="actions"><button type="button" class="s" data-a="stop">취소</button><button>저장</button></div></form><p class="err" role="alert"></p>${suggest()}</div></div>`);
}
const none = '<p class="mute">내역이 없습니다.</p>';
const search = states => `<div class="filters"><label>검색<input id="q" type="search" value="${esc(S.q)}" placeholder="이름, 번호, 지역"></label><label>상태<select id="st">${opts(["전체",...states],S.st)}</select></label></div><div id="list"></div>`;

function listing() {
  const box = main.querySelector("#list"); if (!box) return;
  const k = S.page === "회원관리" ? "drivers" : "cars", q = S.q.trim().toLowerCase();
  const all = Store.db[k];
  const hit = all.filter(x => (S.st==="전체" || x.state===S.st) &&
    (k==="drivers" ? [x.name,x.phone,x.area] : [x.no,x.ton,x.type,x.driver]).join(" ").toLowerCase().includes(q));
  const pages = Math.max(1, Math.ceil(hit.length/10)); S.n = Math.min(S.n,pages);
  const unit = k==="drivers" ? "명" : "대";
  S.hit = hit;
  sheet();
  box.innerHTML = `<p><b>검색 결과 ${hit.length}${unit}</b> <span class="mute">/ 전체 ${all.length}${unit}</span> <button class="s" data-a="csv-list">엑셀 내려받기</button></p>` +
    (hit.slice((S.n-1)*10, S.n*10).map(x => { const d = k==="drivers"; return `<article class="item"><div class="title">${tag(x.state)}<b>${esc(d?x.name:x.no)}</b></div><div class="fields">${d ? field("연락처",`<a href="tel:${esc(x.phone.replace(/[^0-9+]/g,""))}"${window.SINGLE?' target="_blank"':""}>${esc(x.phone)}</a>`)+field("지역",x.area) : field("톤수",x.ton)+field("유형",x.type)+field("담당 기사",dname(x.driver))+field("보험 만료",`<span class="${x.due<=day(30)?"warn":""}">${x.due}</span>`)}</div>${act(k,x.id,(d?btn("번호 복사","tel",k,x.id):"")+(canWrite()?btn(d?(x.state==="활동"?"정지":"활동 전환"):(x.state==="운행가능"?"정비 전환":"운행 복귀"),"toggle",k,x.id):""))}</article>` }).join("") || none) +
    `<div class="pager"><button data-n="${S.n-1}" ${S.n===1?"disabled":""}>이전</button>${Array.from({length:pages},(_,i)=>`<button data-n="${i+1}" ${S.n===i+1?'aria-current="page"':""}>${i+1}</button>`).join("")}<button data-n="${S.n+1}" ${S.n===pages?"disabled":""}>다음</button></div>`;
}

const PAGES = {
  대시보드() {
    const t = Store.db.jobs.filter(j => j.date===day(0) && j.state!=="취소");
    const due = Store.db.cars.filter(c => c.due <= day(30));
    return `<div class="stats">${[["오늘 배차",t.length],["운행중",t.filter(j=>j.state==="운행중").length],["수락 대기",t.filter(j=>j.state==="배정").length],["승인 대기",Store.db.drivers.filter(d=>d.state==="승인대기").length]].map(([l,v],i)=>`<button class="card stat" data-to="${i===3?"회원관리":"배차관리"}" data-f2="${["오늘","운행중","배정","승인대기"][i]}"><span class="mute">${l} ›</span><strong>${v}</strong></button>`).join("")}</div>` +
      card("센터별 오늘 배차", AREAS.map(a=>`<div class="row"><b>${a}</b><span>${t.filter(j=>j.area===a).length}건</span></div>`).join("")) +
      card("보험 만료 30일 이내", due.map(c=>`<div class="row"><b>${esc(c.no)}</b><span>${c.due}</span></div>`).join("") || none);
  },
  타임라인() {
    const list = Store.db.jobs.filter(j => j.date===S.date && j.state!=="취소" && (S.area==="전체"||j.area===S.area));
    const min = t => { const [h,m] = t.split(":"); return +h*60 + +m };
    const lanes = [...new Set(list.map(j=>j.car))].map(id => `<div class="lane"><span>${esc(id)}<br>${dname(list.find(j=>j.car===id).driver)}</span><div class="track">${list.filter(j=>j.car===id).map(j=>`<div class="bar ${j.state==="완료"?"done":TONE[j.state]}" style="left:${min(j.stime)/14.4}%;width:${(min(j.etime)-min(j.stime))/14.4}%" title="${j.client} ${hm(j.stime)}~${hm(j.etime)}">${j.area} ${j.state}</div>`).join("")}</div></div>`).join("");
    return card("조회 조건", `<div class="group"><button class="s" data-a="day" data-v="-1">◀ 전날</button><button class="s" data-a="day" data-v="0">오늘</button><button class="s" data-a="day" data-v="1">다음날 ▶</button></div><div class="filters"><label>날짜<input type="date" id="date" value="${S.date}"></label><label>센터<select id="area">${opts(["전체",...AREAS],S.area)}</select></label></div>`) +
      card(`배차 타임라인 (${list.length}건)`, lanes ? `<div class="tl"><div><div class="lane"><span></span><span class="hours">${[0,3,6,9,12,15,18,21].map(h=>`<span>${h}시</span>`).join("")}</span></div>${lanes}</div></div>` : none) +
      card("상세", list.sort((a,b)=>a.stime.localeCompare(b.stime)).map(jobRow).join("") || none);
  },
  배차관리() {
    return fold("배차 등록", `<form class="grid" data-f="jobs"><label>운행일<input type="date" name="date" value="${day(0)}" required></label><label>시작<input type="time" name="stime" value="07:00" required></label><label>종료<input type="time" name="etime" value="15:00" required></label><label>거래처<select name="client">${opts(Object.keys(CLIENTS))}</select></label><label>센터<select name="area"></select></label>${who("","")}<label>운임(원, 선택)<input type="number" name="fare" min="0"></label><button>배차 등록</button></form>${suggest()}<p><label><input type="checkbox" id="auto" style="width:auto" ${autoOn()?"checked":""}> 시간에 따라 상태 자동 진행</label></p>`) +
      card("배차 목록", `<div class="filters"><label>보기<select id="jf">${["전체","오늘","운행중","배정"].map(v=>`<option value="${v}"${v===S.jf?" selected":""}>${v==="배정"?"오늘 수락 대기":v==="운행중"?"오늘 운행중":v}</option>`).join("")}</select></label><label>검색<input id="jq" type="search" placeholder="기사, 차량, 센터" value="${esc(S.jq)}"></label><button class="s" data-a="copy">어제 배차 복사</button><button class="s" data-a="csv-jobs">엑셀 내려받기</button></div>` + '<div id="jobs">' + (jobPage() || none) + "</div>");
  },
  회원관리() { return fold("기사 등록", `<form class="grid" data-f="drivers"><label>이름<input name="name" required></label><label>연락처<input name="phone" type="tel" required></label><label>지역<select name="area">${opts(AREAS)}</select></label><button>등록</button></form>`) + card("회원 조회", search(["활동","승인대기","정지"])) },
  차량관리() { return fold("차량 등록", `<form class="grid" data-f="cars"><label>차량번호<input name="no" required></label><label>톤수<select name="ton">${opts(TONS)}</select></label><label>유형<select name="type">${opts(["냉장","냉동","상온"])}</select></label><label>담당 기사<input name="driver" list="dl-drv"></label><label>보험 만료일<input type="date" name="due" required></label><button>등록</button></form>${suggest()}`) + card("차량 조회", search(["운행가능","정비중"])) },
  정산() {
    return card("이번 달 기사별 정산", '<button class="s" data-a="csv-pay">엑셀 내려받기</button>' + (settle().map(([id,[c,s]])=>`<div class="row"><b>${dname(id)}</b><span>${c}건 · ${won(s)}</span></div>`).join("") || none));
  }
};
function sync() {
  const f = main.querySelector('[data-f="jobs"]'); if (!f) return;
  const c = CLIENTS[f.client.value];
  const fill = (el,h) => { const v = el.value; el.innerHTML = h; if ([...el.options].some(o=>o.value===v)) el.value = v };
  fill(f.area, opts(c.areas));
}
function render(msg="") {
  document.querySelectorAll("nav [data-p]").forEach(b => b.dataset.p===S.page ? b.setAttribute("aria-current","page") : b.removeAttribute("aria-current"));
  main.innerHTML = `<h1>${S.page}</h1>${PAGES[S.page]()}`; if (msg) toast(msg);
  sync(); listing(); sheet();
  const tl = main.querySelector(".tl"); if (tl && S.page==="타임라인") { const x = Math.min(...[...tl.querySelectorAll(".bar")].map(e=>e.offsetLeft)); tl.scrollLeft = Math.max(0,x-8) }
  if (!canWrite()) main.querySelectorAll('details, form, [data-a="toggle"], [data-a="del"], [data-a="edit"], [data-a="copy"]').forEach(e => e.remove());
  const n = alerts().length;
  document.querySelectorAll('nav [data-p="알림"] .cnt').forEach(e => { e.textContent = n; e.hidden = !n });
  const dot = document.getElementById("bellDot"); if (dot) dot.hidden = !n;
}
const save = (k,row,remove) => { loading(true); return Store.write(k,row,remove).catch(e => render("저장 실패: "+e.message)).finally(() => loading(false)) };
async function initApp() {
  if (sb ? !(await sb.auth.getSession()).data.session : !get("sessionStorage","jwin")) return go("logistics");
  S = { page:"대시보드", q:"", st:"전체", n:1, date:day(0), area:"전체", armed:null, edit:null, jf:"전체", period:"주간", month:day(0).slice(0,7), jn:1, jq:"" };
  main = document.querySelector("main");
  const root = document.querySelector(".shell"), nav = root.querySelector("nav");
  const drawer = open => { if (open) document.querySelector(".toast")?.remove(); root.classList.toggle("open",open); root.querySelector("[data-menu]").setAttribute("aria-expanded",open) };
  const ICON = {"대시보드":"▥","타임라인":"◷","배차관리":"▤","회원관리":"♙","차량관리":"▦","정산":"◎","알림":"♧","통계":"▧","변경이력":"↺","휴지통":"⌫","권한·백업":"◫","백업":"◫"}, ROLE = { "최고관리자":"최고관리자", "배차담당":"일반 관리자", "조회":"조회" };
  const chip = () => {
    const m = Store.me, nm = m.name || m.login_id || "사용자";
    document.getElementById("avatar").textContent = String(nm).trim().charAt(0).toUpperCase();
    document.getElementById("who").textContent = `${nm} · @${m.login_id}`;
    document.getElementById("roleBadge").textContent = ROLE[m.role] || m.role;
  };
  const EXTRA = '<div class="bottom"><button class="nav-item" data-a="out"><span>↪</span>로그아웃</button></div>';
  const menu = () => nav.innerHTML = GROUPS.map(([g,l]) => { const ok = l.filter(p => PAGES[p] && (isTop()||!TOP.includes(p))); return ok.length ? `<p class="grp">${g}</p>`+ok.map(p=>`<button class="nav-item" data-p="${p}"><span>${ICON[p]||"▪"}</span>${p}${p==="알림"?'<b class="cnt" hidden></b>':""}</button>`).join("") : "" }).join("") + EXTRA;
  document.onkeydown = e => { if (e.key==="Escape") { drawer(false); S.edit = null; sheet() } };
  let x0 = null;
  root.ontouchstart = e => { const x = e.touches[0].clientX; x0 = root.classList.contains("open") || x<30 ? x : null };
  root.ontouchend = e => { if (x0===null) return; const d = e.changedTouches[0].clientX - x0; if (Math.abs(d)>60) drawer(d>0) };
  root.oninput = e => {
    if (e.target.id==="q") { S.q = e.target.value; S.n = 1; listing() }
    else if (e.target.id==="jq") { S.jq = e.target.value; S.jn = 1; main.querySelector("#jobs").innerHTML = jobPage() || none }
  };
  root.onchange = e => {
    const t = e.target;
    if (t.type==="file") return onFile(t);
    if (t.dataset.role) return isTop() && Store.setRole(t.dataset.role,t.value).then(()=>render("권한을 변경했습니다."), err=>render("변경 실패: "+err.message));
    if (t.id==="period") { S.period = t.value; return render() }
    if (t.id==="st") { S.st = t.value; S.n = 1; listing() }
    else if (t.id==="date" || t.id==="area") { S[t.id] = t.value; render() }
    else if (t.id==="month") { S.month = t.value || day(0).slice(0,7); render() }
    else if (t.id==="jf") { S.jn = 1; S.jf = t.value; render() }
    else if (t.name==="client") { if (t.form.dataset.f==="edit") t.form.area.innerHTML = opts(CLIENTS[t.value].areas); else sync() }
    else if (t.name==="car") { const c = Store.db.cars.find(c=>c.no===t.value.trim()); if (c?.driver) t.form.driver.value = c.driver }
    else if (t.id==="auto") { put("localStorage","jwauto",t.checked?"1":"0"); auto().then(()=>render()) }
  };
  root.onsubmit = e => {
    e.preventDefault();
    const k = e.target.dataset.f, x = Object.fromEntries(new FormData(e.target));
    clean(x); x.id = Date.now();
    if (!canWrite()) return;
    const fail = m => toast(m);
    if (k==="jobs") {
      x.car = x.car.trim(); x.driver = x.driver.trim(); x.fare = x.fare==="" ? null : +x.fare; x.state = "배정"; x.manual = false;
      if (!x.car || !x.driver) return fail("차량번호와 기사 이름을 적어 주세요.");
      if (Store.db.cars.find(c=>c.no===x.car)?.state==="정비중") return fail("정비중인 차량입니다.");
      if (Store.db.drivers.find(d=>d.name===x.driver)?.state==="정지") return fail("정지된 기사입니다.");
      if (x.etime <= x.stime) return fail("종료 시간은 시작 시간보다 늦어야 합니다.");
      if (busy(x)) return fail("같은 시간에 이미 배차가 있습니다.");
    }
    if (k==="edit") {
      const t = S.edit.k, old = find(t,S.edit.id); delete x.id;
      const bad = m => e.target.parentElement.querySelector(".err").textContent = m;
      const done = () => { S.edit = null; render("수정했습니다.") };
      if (t==="jobs") {
        if (locked(old)) return bad("완료된 배차는 최고관리자만 고칠 수 있습니다.");
        const back = STEPS.indexOf(x.state)<STEPS.indexOf(old.state);
        const next = { ...old, ...x, car:x.car.trim(), driver:x.driver.trim(), fare:x.fare===""?null:+x.fare, manual: back || !!old.manual };
        if (next.etime<=next.stime) return bad("종료 시간은 시작 시간보다 늦어야 합니다.");
        if (overlap(next)) return bad("같은 시간에 이미 배차가 있습니다.");
        const apply = () => { Object.assign(old,next); done(); return save(t,old) };
        return next.state==="완료" && old.state!=="완료" ? ask("완료 처리할까요?", about(next), "완료 처리").then(ok => ok && apply()) : apply();
      }
      if (t==="cars") {
        x.no = x.no.trim(); x.driver = x.driver.trim() || null;
        if (Store.db.cars.some(c=>c!==old && c.no===x.no)) return bad("이미 등록된 차량번호입니다.");
      } else {
        x.name = x.name.trim();
        if (Store.db.drivers.some(d=>d!==old && d.name===x.name)) x.name = `${base(x.name)}(${tail(x.phone)})`;
        if (Store.db.drivers.some(d=>d!==old && d.name===x.name)) return bad("같은 이름과 번호 뒷자리의 기사가 있습니다.");
      }
      const key = t==="cars" ? "no" : "name", before = old[key];
      Object.assign(old,x); rename(t,before,old[key]); done();
      return save(t,old);
    }
    if (k==="drivers") {
      x.name = x.name.trim();
      const same = Store.db.drivers.filter(d=>base(d.name)===base(x.name));
      if (same.some(d=>tail(d.phone)===tail(x.phone))) return fail("같은 이름과 번호 뒷자리의 기사가 이미 있습니다.");
      if (same.length) {
        x.name = `${base(x.name)}(${tail(x.phone)})`;
        same.filter(d=>d.name===base(d.name)).forEach(d => { const before = d.name; d.name = `${before}(${tail(d.phone)})`; rename("drivers",before,d.name); save("drivers",d) });
      }
    }
    if (k==="cars") { x.no = x.no.trim(); if (Store.db.cars.some(c=>c.no===x.no)) return fail("이미 등록된 차량번호입니다.") }
    if (k==="drivers") x.state = "활동";
    if (k==="cars") { x.driver = x.driver.trim() || null; x.state = "운행가능" }
    Store.db[k].push(x); render(); save(k,x);
  };
  root.onclick = e => {
    if (e.target.classList.contains("dim")) return drawer(false);
    const b = e.target.closest("button"); if (!b) return;
    const { p, a, k, id, n } = b.dataset;
    if (b.hasAttribute("data-menu")) return drawer(!root.classList.contains("open"));
    if (b.dataset.to) { const v = b.dataset.f2; Object.assign(S,{ jq:"", page:b.dataset.to, q:"", n:1, edit:null, st:v==="승인대기"?v:"전체", jf:v==="승인대기"?"전체":v }); return render() }
    if (b.dataset.jn) { S.jn = +b.dataset.jn; return render() }
    if (n) { S.n = +n; return listing() }
    if (p) { Object.assign(S,{jq:"",jn:1,page:p,q:"",st:"전체",n:1,armed:null,edit:null,jf:"전체"}); drawer(false); render(); auto().then(c => c && render()); return scrollTo(0,0) }
    if (a==="sched") return location.href = "../scheduler.html";
    if (a==="home") return go();
    if (a==="out") return Promise.resolve(sb.auth.signOut()).then(go);
    if (!a) return;
    if (a==="day") { const v = +b.dataset.v; S.date = v ? new Date(Date.parse(S.date) + v*864e5).toISOString().slice(0,10) : day(0); return render() }
    if (a==="photo") {
      const v = document.createElement("div"); v.className = "viewer"; v.onclick = () => v.remove();
      const img = new Image(); img.src = find("jobs",id).photo; img.alt = "인수증"; v.append(img, "화면을 누르면 닫힙니다");
      return root.append(v);
    }
    if (a==="backup") return saveFile("백업_"+day(0)+".json", new Blob([JSON.stringify({ ...Store.db, logs:Store.logs })]));
    if (a==="csv-stat") return csv("통계", [["날짜","배차","완료","취소","완료 운임"], ...stats().rows]);
    if (!canWrite() && (a==="copy"||a==="toggle"||a==="del"||a==="step"||a==="cancel")) return;
    if (a==="copy") return copyYesterday();
    if (a==="tel") {
      const t = find("drivers",id).phone;
      return Promise.resolve(navigator.clipboard?.writeText(t) ?? Promise.reject()).then(() => b.textContent = "복사됨", () => b.textContent = t);
    }
    if (a==="csv-list") return S.page==="회원관리"
      ? csv("회원목록", [["이름","연락처","지역","상태"], ...S.hit.map(d=>[d.name,d.phone,d.area,d.state])])
      : csv("차량목록", [["차량번호","톤수","유형","담당 기사","보험 만료","상태"], ...S.hit.map(c=>[c.no,c.ton,c.type,c.driver,c.due,c.state])]);
    if (a==="stop") { S.edit = null; return sheet() }
    if (a==="edit") { S.edit = { k, id }; return sheet() }
    if (a==="csv-jobs") return csv("배차목록", [["운행일","시작","종료","거래처","센터","차량","기사","운임","상태"], ...jobList().map(j=>[j.date,hm(j.stime),hm(j.etime),j.client,j.area,j.car,j.driver,j.fare,j.state])]);
    if (a==="csv-pay") return csv("정산", [["기사","완료 건수","운임 합계"], ...settle().map(([id,[c,s]])=>[id,c,s])]);
    if (a==="restore") {
      const t = Store.trash.find(t => t.id==id); if (!t || !isTop()) return;
      if (t.tbl==="jobs" && overlap(t.data)) return render("같은 시간에 다른 배차가 있어 복원할 수 없습니다.");
      loading(true);
      return Store.restore(t).then(() => render("복원했습니다."), err => render("복원 실패: "+err.message)).finally(() => loading(false));
    }
    if (a==="seen") return confirmAlerts([b.dataset.key]);
    if (a==="seen-all") return confirmAlerts(alerts().map(x=>x[3]));
    const x = find(k,id);
    if (!x) return;
    if (a==="dlphoto") {
      const bytes = Uint8Array.from(atob(x.photo.split(",")[1]), c => c.charCodeAt(0));
      return saveFile(`인수증_${x.date}_${x.id}.jpg`, new Blob([bytes], { type:"image/jpeg" }));
    }
    if (k==="jobs" && ["step","cancel","del","edit"].includes(a) && locked(x)) return;
    if (a==="step") {
      const state = b.dataset.v || "배정";
      if (state===x.state) return;
      const apply = () => {
        const j = find("jobs",id), next = { ...j, state, manual: STEPS.indexOf(state)<STEPS.indexOf(j.state) };
        if (overlap(next)) return render("같은 시간에 다른 배차가 있어 되돌릴 수 없습니다.");
        Object.assign(j,next); render(); return save("jobs",j);
      };
      return state==="완료" ? ask("완료 처리할까요?", about(x)+(isTop()?"":"<br>완료 후에는 최고관리자만 고칠 수 있습니다."), "완료 처리").then(ok => ok && apply()) : apply();
    }
    if (a==="del") {
      const label = k==="jobs" ? about(x) : esc(k==="drivers" ? x.name : x.no);
      return ask("삭제할까요?", label+"<br>삭제하면 휴지통으로 이동합니다.", "삭제").then(ok => {
        if (!ok) return;
        Store.db[k] = Store.db[k].filter(y => y.id!==x.id); k==="jobs" ? render() : listing();
        return save(k,x,true);
      });
    }
    if (a==="toggle") x.state = k==="drivers" ? (x.state==="활동"?"정지":"활동") : (x.state==="운행가능"?"정비중":"운행가능");
    if (a==="next") x.state = NEXT[x.state];
    if (a==="cancel") { x.state = "취소"; x.manual = true }
    k==="jobs" ? render() : listing(); save(k,x);
  };
  loading(true);
  try { await Store.load(); menu(); chip(); render(); loading(false); if (await auto()) render() } catch (err) { loading(false); main.innerHTML = `<p class="err">${esc(err.message)}</p><button data-a="out">로그아웃</button>` }
}
