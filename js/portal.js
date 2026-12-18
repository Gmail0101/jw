const sb = supabase.createClient(SB_URL, SB_KEY);
const DEST = { logistics:{ url:"logistics/app.html", name:"물류시스템" }, scheduler:{ url:"scheduler.html", name:"스케줄러" } };
const $ = s => document.querySelector(s);
const dialog = $(".back"), loginForm = $("#loginForm"), signupForm = $("#signupForm");
let target = null;
// 메일 인증·비밀번호 재설정 링크로 들어오면 스케줄러가 처리
if (/access_token|type=recovery|type=signup|[?&]code=/.test(location.search + location.hash)) location.replace("scheduler.html" + location.search + location.hash);
const say = (m, ok) => document.querySelectorAll(".msg").forEach(e => { e.textContent = m; e.classList.toggle("ok", !!ok) });
async function profile() {
  const { data:{ user } } = await sb.auth.getUser();
  if (!user) return false;
  const { data } = await sb.from("profiles").select("username,display_name,role,approval_status").eq("id", user.id).single();
  return data || null;
}
const allowed = (p,to) => p.role==="admin" || (p.approval_status==="approved" && (to==="scheduler" || p.role==="manager"));
function openDialog(mode, to) {
  target = to ?? null; say("");
  $("#dest").textContent = target ? DEST[target].name + "으로 이동합니다." : "";
  loginForm.hidden = mode!=="login"; signupForm.hidden = mode!=="signup";
  dialog.hidden = false; (mode==="login" ? loginForm : signupForm).querySelector("input").focus();
}
function notice(title, text, after) {
  const v = document.createElement("div"); v.className = "back notice";
  v.innerHTML = '<div class="sheet" role="alertdialog" aria-modal="true" aria-labelledby="nt"><h2 id="nt"></h2><p></p><div class="actions one"><button>확인</button></div></div>';
  v.querySelector("h2").textContent = title; v.querySelector("p").textContent = text;
  const btn = v.querySelector("button"); btn.onclick = () => { v.remove(); if (after) after() };
  document.body.append(v); btn.focus();
}
async function enter(to) {
  const p = await profile();
  if (p===false) return openDialog("login", to);
  dialog.hidden = true;
  if (!p) return say("사용자 정보를 불러오지 못했습니다. 다시 로그인하거나 관리자에게 문의해 주세요.");
  if (p.role!=="admin" && p.approval_status!=="approved") {
    await sb.auth.signOut(); await renderTop();
    return p.approval_status==="rejected" ? notice("승인되지 않았습니다","관리자에게 문의해 주세요.") : notice("승인 대기 중입니다","환영합니다.\n관리자 승인 후 로그인이 가능합니다.");
  }
  if (!allowed(p,to)) return say("물류시스템은 관리자 전용입니다.");
  location.href = DEST[to].url;
}
async function renderTop() {
  const p = await profile(), box = $("#who");
  box.innerHTML = "";
  const btn = (t, cls, fn) => { const b = document.createElement("button"); b.textContent = t; b.className = cls; b.onclick = fn; return b };
  if (p===null) return box.append(btn("로그아웃","link",async () => { await sb.auth.signOut(); location.href = "index.html" }));
  if (p===false) { const d = document.createElement("span"); d.className = "top"; d.append(btn("로그인","",() => openDialog("login")), btn("회원가입","main",() => openDialog("signup"))); return box.append(d) }
  box.append((p.display_name || p.username) + "님 ", btn("로그아웃","link",async () => { await sb.auth.signOut(); location.href = "index.html" }));
}
document.querySelectorAll(".door").forEach(b => b.onclick = () => { say(""); enter(b.dataset.to) });
document.querySelectorAll("[data-close]").forEach(b => b.onclick = () => { dialog.hidden = true });
document.querySelectorAll("[data-mode]").forEach(b => b.onclick = () => openDialog(b.dataset.mode, target));
document.onkeydown = e => { if (e.key==="Escape") dialog.hidden = true };
loginForm.onsubmit = async e => {
  e.preventDefault();
  const email = loginForm.username.value.trim().toLowerCase() + "@users.scheduler.invalid";
  const { error } = await sb.auth.signInWithPassword({ email, password:loginForm.password.value });
  if (error) return say("아이디 또는 비밀번호가 맞지 않습니다.");
  loginForm.password.value = ""; say(""); dialog.hidden = true; await renderTop();
  if (target) enter(target);
};
signupForm.onsubmit = async e => {
  e.preventDefault();
  const f = signupForm, username = f.username.value.trim().toLowerCase(), name = f.name.value.trim();
  if (f.password.value !== f.confirm.value) return say("비밀번호가 일치하지 않습니다.");
  if (!/^[a-z0-9._-]{3,30}$/.test(username)) return say("아이디는 영문 소문자, 숫자, ., _, -만 사용해 3~30자로 입력해 주세요.");
  const { data, error } = await sb.functions.invoke("signup", { body:{ username, display_name:name, password:f.password.value } });
  if (error || !data?.success) return say(data?.message || "회원가입에 실패했습니다. 잠시 후 다시 시도해 주세요.");
  f.reset(); say(""); dialog.hidden = true; notice("환영합니다","회원가입이 접수되었습니다.\n관리자 승인 후 로그인이 가능합니다.", () => openDialog("login"));
};
renderTop();
const to = new URLSearchParams(location.search).get("to");
if (DEST[to]) profile().then(p => p===false && openDialog("login", to));
