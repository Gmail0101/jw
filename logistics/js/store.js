const sb = SB_URL && SB_KEY ? supabase.createClient(SB_URL, SB_KEY) : null;
const get = (s,k) => { try { return window[s].getItem(k) } catch { return null } };
const put = (s,k,v) => { try { window[s].setItem(k,v); return true } catch { return false } };
const read = (k,d) => JSON.parse(get("localStorage",k) || "null") || d;
const day = n => { const d = new Date(Date.now() + n*864e5); return new Date(d - d.getTimezoneOffset()*6e4).toISOString().slice(0,10) };
const go = to => location.href = "../index.html" + (to ? "?to=" + to : "");
function sample() {
  const drivers = Array.from({length:23}, (_,i) => ({ id:i+1, name:"예시기사"+String(i+1).padStart(2,"0"), phone:"010-0000-"+String(i+1).padStart(4,"0"), area:AREAS[i%4], state:i%7===6?"승인대기":"활동" }));
  const cars = Array.from({length:8}, (_,i) => ({ id:101+i, no:"예시 "+String(i+1).padStart(2,"0"), ton:TONS[i%5], type:["냉장","냉동","상온"][i%3], driver:i+1, due:day(i===1?20:200), state:"운행가능" }));
  const jobs = [[0,0,"05:00","11:00","운행중"],[1,0,"07:00","15:00","배정"],[2,0,"04:00","09:00","완료"],[3,0,"10:00","18:00","수락"],[4,-1,"05:00","11:00","완료"],[5,-1,"07:00","15:00","완료"]].map(([c,d,s,e,state],i) =>
    ({ id:201+i, date:day(d), stime:s, etime:e, client:c===1?"삼성웰스토리":"CJ Freshway", area:c===1?"평택센터":AREAS[c%3], car:101+c, driver:1+c, fare:150000, state, photo:null }));
  return { drivers, cars, jobs };
}
// 화면에 코드로 해석될 수 있는 문자는 제거
const clean = r => { for (const k in r) if (k!=="photo" && typeof r[k]==="string") r[k] = r[k].replace(/[<>"]/g,""); return r };
const Store = {
  db: { drivers:[], cars:[], jobs:[] }, me:null, accounts:[], logs:[], trash:[], trashReady:true,
  async load() {
    if (!sb) {
      this.db = read("jw4") || sample(); put("localStorage","jw4",JSON.stringify(this.db));
      const acc = read("jwacc",{}), id = get("sessionStorage","jwin");
      this.accounts = Object.entries(acc).map(([k,a]) => ({ id:k, login_id:k, name:a.name, role:a.role }));
      this.me = this.accounts.find(a => a.id===id); this.logs = read("jwlog",[]);
    } else {
      const uid = (await sb.auth.getUser()).data.user?.id;
      const p = await sb.from("profiles").select("username,display_name,role,approval_status").eq("id",uid).single();
      if (p.error || !p.data) throw new Error("사용자 정보를 불러오지 못했습니다. 다시 로그인해 주세요.");
      const role = p.data.role==="admin" ? "최고관리자" : p.data.role==="manager" && p.data.approval_status==="approved" ? "배차담당" : null;
      this.me = role && { id:uid, login_id:p.data.username, name:p.data.display_name, role };
      if (this.me) {
      const all = async t => {
        const col = t==="jobs" ? "date" : t==="admins" ? "login_id" : "id", asc = t!=="jobs" && t!=="logs", out = [];
        for (let i=0; ; i+=1000) {
          let q = sb.from(t).select("*").order(col,{ ascending:asc });
          if (col!=="id") q = q.order("id",{ ascending:asc });
          const { data, error } = await q.range(i, t==="logs" ? 199 : i+999);
          if (error) throw error;
          out.push(...(t==="logs"||t==="trash" ? data : data.map(clean)));
          if (t==="logs" || data.length<1000) return out;
        }
      };
        for (const k of ["drivers","cars","jobs"]) this.db[k] = await all(k,"id");
        this.logs = role==="최고관리자" ? await all("logs","id") : [];
        this.trash = []; this.trashReady = true;
        if (role==="최고관리자") try { this.trash = (await all("trash")).reverse() } catch { this.trashReady = false }
      }
    }
    if (!this.me || this.me.role==="승인대기") throw new Error("물류관리는 최고관리자와 일반 관리자만 사용할 수 있습니다.");
  },
  log(table,action,detail) {
    this.logs.unshift({ at:new Date().toISOString(), who:this.me.login_id, tbl:table, action, detail });
    this.logs = this.logs.slice(0,200); put("localStorage","jwlog",JSON.stringify(this.logs));
  },
  async restore(t) {
    const row = clean({ ...t.data });
    if (sb) {
      const { error } = await sb.from(t.tbl).insert(row); if (error) throw error;
      await sb.from("trash").delete().eq("id",t.id); return this.load();
    }
    const list = this.db[t.tbl];
    if (list.some(x => x.id===row.id || (t.tbl==="cars" && x.no===row.no))) throw new Error("같은 자료가 이미 있습니다.");
    list.push(row); await this.write(t.tbl,row);
    this.trash = this.trash.filter(x => x.id!==t.id); put("localStorage","jwtrash",JSON.stringify(this.trash));
  },
  async write(k,row,remove) {
    if (sb) {
      const { error } = remove ? await sb.from(k).delete().eq("id",row.id) : await sb.from(k).upsert(row);
      await this.load(); if (error) throw error; return;
    }
    const old = read("jw4",sample())[k].find(x => x.id===row.id);
    if (!put("localStorage","jw4",JSON.stringify(this.db))) { this.db = read("jw4"); throw new Error("저장 공간이 부족합니다.") }
    const diff = old && !remove ? Object.keys(row).filter(f => String(old[f])!==String(row[f])).map(f => f==="photo" ? "사진 변경" : `${f}: ${old[f]} → ${row[f]}`).join(", ") : "";
    this.log(k, remove?"삭제":old?"수정":"등록", `${row.name || row.no || row.date+" "+row.area} ${diff}`);
  }
};
