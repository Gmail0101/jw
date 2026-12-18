const isTop = () => Store.me?.role==="최고관리자";
const canWrite = () => Store.me?.role!=="조회";
const TOP = ["변경이력","휴지통","백업"];
const row = (a,b) => `<div class="row"><b>${a}</b><span>${b}</span></div>`;
function alerts() {
  const d = Store.db, now = new Date().toTimeString().slice(0,5), a = [];
  d.jobs.filter(j => j.date===day(0) && j.state==="배정").forEach(j => a.push([j.stime<=now?"시작 시간 지남":"수락 대기", `${j.area} ${hm(j.stime)} · ${dname(j.driver)}`, "배차관리"]));
  d.jobs.filter(j => j.state==="완료" && !j.photo && j.date>=day(-3)).forEach(j => a.push(["인수증 없음", `${j.date} ${j.area} · ${dname(j.driver)}`, "배차관리"]));
  d.cars.filter(c => c.due<=day(30)).forEach(c => a.push(["보험 만료", `${esc(c.no)} · ${c.due}`, "차량관리"]));
  d.drivers.filter(x => x.state==="승인대기").forEach(x => a.push(["기사 승인", esc(x.name), "회원관리"]));
  const seen = JSON.parse(get("localStorage","jwseen_"+Store.me.id) || "[]");
  return a.map(x => [...x, x[0]+"|"+x[1]]).filter(x => !seen.includes(x[3]));
}
function confirmAlerts(keys) {
  const k = "jwseen_"+Store.me.id;
  put("localStorage",k,JSON.stringify([...JSON.parse(get("localStorage",k) || "[]"), ...keys].slice(-500)));
  render();
}
function stats() {
  const week = S.period==="주간", from = day(-6);
  const list = Store.db.jobs.filter(j => week ? j.date>=from && j.date<=day(0) : j.date.startsWith(S.month));
  const sum = l => { const done = l.filter(j=>j.state==="완료"); return [l.length, done.length, l.filter(j=>j.state==="취소").length, done.reduce((s,j)=>s+ +j.fare,0)] };
  const rows = [...new Set(list.map(j=>j.date))].sort().reverse().map(d => [d, ...sum(list.filter(j=>j.date===d))]);
  return { label: week ? `${from} ~ ${day(0)}` : `${S.month.replace("-","년 ")}월`, total:sum(list), rows, list, sum };
}
const tbl = (h,r) => `<div class="tl"><table><tr>${h.map(x=>`<th>${x}</th>`).join("")}</tr>${r.map(c=>`<tr>${c.map(x=>`<td>${x}</td>`).join("")}</tr>`).join("")}</table></div>`;
Object.assign(PAGES, {
  알림() { return card("확인할 일", (alerts().length ? '<button class="s" data-a="seen-all">모두 확인</button>' : "") + (alerts().map(([t,d,p,key]) => `<div class="row"><div><span class="tag">${t}</span>${d}</div><button class="s" data-to="${p}" data-f2="${t==="기사 승인"?"승인대기":"전체"}">보기</button> <button class="s" data-a="seen" data-key="${key.replace(/"/g,"&quot;")}">확인</button></div>`).join("") || none)) },
  통계() {
    const s = stats(), [all,done,cancel,fare] = s.total;
    return `<div class="filters card"><label>기간<select id="period">${opts(["주간","월간"],S.period)}</select></label>${S.period==="월간" ? `<label>월 선택<input type="month" id="month" value="${S.month}"></label>` : ""}<button data-a="csv-stat">엑셀 내려받기</button></div>` +
      card(s.label, row("배차",all+"건")+row("완료",done+"건")+row("취소",cancel+"건")+row("완료 운임",won(fare))) +
      card("거래처별", Object.keys(CLIENTS).map(c => { const v = s.sum(s.list.filter(j=>j.client===c)); return row(c, `${v[0]}건 · ${won(v[3])}`) }).join("")) +
      card("일자별", tbl(["날짜","배차","완료","취소","운임"], s.rows.map(([d,a,b,c,f])=>[d,a,b,c,won(f)])));
  },
  휴지통() {
    const name = { jobs:"배차", drivers:"회원", cars:"차량" };
    if (!Store.trashReady) return card("휴지통", '<p class="warn">DB 업데이트 SQL을 실행해야 휴지통을 쓸 수 있습니다.</p>');
    return card("삭제한 자료", Store.trash.map(t => { const d = t.data; return `<div class="row"><div class="info"><span class="tag">${name[t.tbl]}</span><b>${esc(d.name || d.no || d.date+" "+d.area+" · "+d.driver)}</b><small>삭제 ${new Date(t.at).toLocaleString("ko-KR")}</small></div><button class="s" data-a="restore" data-id="${Number(t.id)}">복원</button></div>` }).join("") || none);
  },
  변경이력() { return card("최근 200건", tbl(["일시","계정","대상","작업","내용"], Store.logs.map(l => [new Date(l.at).toLocaleString("ko-KR"),l.who,({jobs:"배차",drivers:"회원",cars:"차량"})[l.tbl]||l.tbl,l.action,l.detail].map(esc)))) },
  백업() { return card("백업", '<button data-a="backup">백업 파일 내려받기</button>') }
});
function shrink(file) {
  return new Promise((ok,no) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const r = Math.min(1, 1000/Math.max(img.width,img.height)), c = document.createElement("canvas"); c.width = img.width*r; c.height = img.height*r; c.getContext("2d").drawImage(img,0,0,c.width,c.height); URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg",.6)) };
    img.onerror = no; img.src = url;
  });
}
async function onFile(t) {
  const file = t.files[0]; if (!file) return;
  try {
    if (t.dataset.photo && canWrite()) {
      const j = find("jobs",t.dataset.photo);
      if (locked(j) && j.photo) return;
      loading(true);
      try { j.photo = await shrink(file); await Store.write("jobs",j) } finally { loading(false) }
      render("인수증을 저장했습니다.");
    } else if (t.hasAttribute("data-restore") && isTop()) {
      const b = JSON.parse(await file.text());
      if (!["drivers","cars","jobs"].every(k => Array.isArray(b[k]) && b[k].every(x => Number.isInteger(x.id)))) throw new Error("백업 파일이 아닙니다.");
      const text = JSON.stringify({ drivers:b.drivers, cars:b.cars, jobs:b.jobs });
      if (!put("localStorage","jw4",text)) throw new Error("저장 공간이 부족합니다.");
      Store.db = JSON.parse(text); Store.log("백업","복원",file.name); render("복원했습니다.");
    }
  } catch (e) { render("처리하지 못했습니다: " + (e.message || "이미지를 확인하세요.")) }
}
if (!window.SINGLE) initApp();
