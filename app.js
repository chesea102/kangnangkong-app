// 강낭콩 성분 사전 — PWA 베타
// 체험 모드: config.js가 비어 있으면 data/seed.json과 이 기기 저장소만 사용
// 연결 모드: Supabase에서 제품·성분을 읽고, 로그인한 사용자의 프로필·리뷰·등록 요청을 저장
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

let ONLINE = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
let sb = null;
let user = null;
let ING = {};
let PRODS = [];
let IMGS = new Set();
let RATINGS = {};      // productId -> [rating...]
let REVIEWS = {};      // productId -> [review...] (불러온 것만)
let MY_REQS = [];

// ---------- 기준 데이터 ----------
const ROLE_VAR = { "용매":"--r8","세정제":"--r2","점증제":"--r3","컨디셔닝제":"--r6","보습제":"--r1","식물 추출물":"--r10","향료":"--r9","보존료":"--r7","pH 조절제":"--r4","기타":"--r8" };
const ROLE_DESC = {
  "용매":"다른 성분을 녹이고 섞어주는 바탕 성분이에요. 보통 전성분 맨 앞에 와요.",
  "세정제":"오염과 기름을 씻어내고 거품을 만드는 성분이에요. 샴푸의 세정력을 결정해요.",
  "점증제":"제품을 걸쭉하게 만들거나 거품을 풍성하게 도와요.",
  "컨디셔닝제":"털을 부드럽게 하고 엉킴과 정전기를 줄여줘요.",
  "보습제":"피부와 털이 마르지 않게 수분이나 유분을 채워줘요.",
  "식물 추출물":"식물에서 뽑은 성분이에요. 브랜드가 내세우는 효과와 관련된 경우가 많아요.",
  "향료":"향을 내는 성분이에요. 어떤 향 성분이 들어갔는지는 보통 공개되지 않아요.",
  "보존료":"세균과 곰팡이가 자라지 않게 해서 제품을 오래 쓸 수 있게 해요.",
  "pH 조절제":"제품의 산성도를 맞춰줘요.",
  "기타":"제품의 안정성이나 사용감을 위해 들어가는 성분이에요."
};
const STATUS = {
  "등급 미정":["--risk-none","등급 미정","아직 판단할 공개 자료가 부족해 등급을 정하지 않았어요."],
  "낮은 위험":["--risk-low","낮은 위험",""],
  "중간 위험":["--risk-mid","중간 위험",""],
  "높은 위험":["--risk-high","높은 위험",""]
};
const RISKS = ["낮은 위험","중간 위험","높은 위험","등급 미정"];
const PURPOSES = [["피부 보습","--r1"],["수분 증발 차단","--r6"],["피부 보호·컨디셔닝","--r10"],["수렴·진정","--r5"],["털 컨디셔닝","--r4"],["세정","--r2"],["향","--r9"],["제품 안정","--r7"],["용매","--r8"]];
const CONCERNS = ["건성","지성","가려움","알레르기","눈물자국","비듬"];
const ALLERGY = ["향료","식물 추출물","견과류 오일","동물성 단백질","콩 단백질","보존료"];
const BREEDS = ["비숑 프리제","말티즈","푸들","포메라니안","시츄","치와와","골든 리트리버","믹스","기타"];
const VERDICT = { avoid:["피하는 게 좋아요","--risk-high"], check:["확인이 필요해요","--risk-mid"], good:["잘 맞을 것 같아요","--risk-low"], unknown:["전성분 미공개","--risk-none"] };
const partial = (p) => p.disc && p.disc !== "공개";
const RQ = { "샴푸":[["period","사용 기간",["1주 미만","1~4주","1~3개월","3개월 이상"]],["skin","피부 반응",["좋아짐","변화 없음","나빠짐"]],["scent","향 강도",["약함","보통","강함"]],["lather","거품·헹굼",["쉬움","보통","어려움"]],["coat","털 상태",["엉킴 줄어듦","윤기","변화 없음","푸석해짐"]],["again","재구매 의사",["있음","고민 중","없음"]]],
  "물티슈":[["period","사용 기간",["1주 미만","1~4주","1~3개월","3개월 이상"]],["skin","피부 반응",["좋아짐","변화 없음","나빠짐"]],["scent","향 강도",["없음","약함","보통","강함"]],["wet","촉촉함",["건조함","적당함","너무 젖음"]],["thick","두께",["얇음","적당함","두꺼움"]],["again","재구매 의사",["있음","고민 중","없음"]]] };
const RATE = ["","별로예요","아쉬워요","괜찮아요","좋아요","최고예요"];
const CATS = [["샴푸",'<path d="M13 4h6v4h-6z"/><path d="M11 12a4 4 0 0 1 4-4h2a4 4 0 0 1 4 4v14a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2z"/>'],
  ["물티슈",'<rect x="5" y="10" width="22" height="15" rx="3"/><path d="M12 10c1-4 7-4 8 0"/>'],
  ["발바닥 밤",'<ellipse cx="16" cy="21" rx="6" ry="5"/><circle cx="9" cy="13" r="2.4"/><circle cx="14" cy="9" r="2.4"/><circle cx="19" cy="9" r="2.4"/><circle cx="24" cy="13" r="2.4"/>'],
  ["영양제",'<rect x="6" y="12" width="20" height="9" rx="4.5" transform="rotate(-35 16 16)"/><path d="m12.5 21.5 7-9.5"/>'],
  ["사료",'<path d="M6 13h20l-2 12H8z"/><path d="M10 13c0-4 12-4 12 0"/>']];

// ---------- 작은 도구 ----------
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
const won = (n) => (n ? Number(n).toLocaleString("ko-KR") + "원" : "가격 확인 중");
const volOf = (p) => (p.vol && p.vol !== "확인 필요" ? p.vol : "");
const pById = (id) => PRODS.find((p) => p.id === id);
const roleColor = (r) => `var(${ROLE_VAR[r] || "--r8"})`;
const riskVar = (st) => `var(${(STATUS[st] || STATUS["등급 미정"])[0]})`;
const today = () => { const d = new Date(); return `${d.getFullYear()}.${String(d.getMonth()+1).padStart(2,"0")}.${String(d.getDate()).padStart(2,"0")}`; };
const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), 2600); }
const perVol = (p, price) => { const v = parseInt(p.vol); return price && v ? Math.round(price / v * 100) : null; };

// ---------- 아이콘 ----------
const bean = (s = 36) => `<svg width="${s}" height="${s}" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="16" fill="#8ACCEB"/><path d="M24 13c9-5 22-2 27 9 5 12-1 26-14 30-11 3-22-1-25-10-2-7 4-9 8-12 4-4-5-12 4-17z" fill="#fff"/><path d="M27 20c5-2 12-1 15 4" stroke="#8ACCEB" stroke-opacity=".55" stroke-width="3" stroke-linecap="round" fill="none"/></svg>`;
const dog = (s = 44) => `<svg width="${s}" height="${s}" viewBox="0 0 64 64" aria-hidden="true" style="flex:none"><rect width="64" height="64" rx="16" fill="#BFE3F3"/><ellipse cx="16" cy="32" rx="8" ry="13" fill="#E8E1D9" transform="rotate(14 16 32)"/><ellipse cx="48" cy="32" rx="8" ry="13" fill="#E8E1D9" transform="rotate(-14 48 32)"/><circle cx="25" cy="20" r="7" fill="#fff"/><circle cx="39" cy="20" r="7" fill="#fff"/><circle cx="32" cy="17" r="7" fill="#fff"/><circle cx="32" cy="34" r="16" fill="#fff"/><circle cx="26" cy="32" r="2.4" fill="#2A2522"/><circle cx="38" cy="32" r="2.4" fill="#2A2522"/><ellipse cx="32" cy="39" rx="3.3" ry="2.5" fill="#2A2522"/><path d="M28.5 42.5q3.5 3 7 0" stroke="#2A2522" stroke-width="1.6" fill="none" stroke-linecap="round"/><ellipse cx="22" cy="39" rx="2.6" ry="1.6" fill="#F2B8B5" opacity=".7"/><ellipse cx="42" cy="39" rx="2.6" ry="1.6" fill="#F2B8B5" opacity=".7"/></svg>`;
const bottle = () => `<svg width="38" height="58" viewBox="0 0 38 58" aria-hidden="true"><rect x="13" y="2" width="12" height="7" rx="2" fill="var(--muted)" opacity=".5"/><rect x="15" y="9" width="8" height="5" fill="var(--muted)" opacity=".35"/><rect x="4" y="14" width="30" height="42" rx="8" fill="var(--line)"/><rect x="9" y="26" width="20" height="16" rx="3" fill="#FFFFFF"/><path d="M15 31c3-2 7-1 8 2 1 3-1 6-4 6-3 1-5-1-5-3 0-2 2-2 2-3s-2-1-1-2z" fill="#2B2230"/></svg>`;
const thumb = (p) => (IMGS.has(p.id) ? `<img src="img/p/${p.id}.webp" alt="" loading="lazy" style="width:100%;height:100%;object-fit:contain;border-radius:inherit">` : bottle());
const paw = (on, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 32 32" aria-hidden="true" style="vertical-align:-3px"><g fill="${on ? "#F4A3A0" : "var(--line)"}"><circle cx="7.6" cy="13" r="3.5"/><circle cx="12.8" cy="7.6" r="3.8"/><circle cx="19.2" cy="7.6" r="3.8"/><circle cx="24.4" cy="13" r="3.5"/><path d="M16 15.2c-4.8 0-9.4 4.8-9.4 8.6 0 2.7 2.3 4.2 4.8 3.8 1.8-.3 3-1.1 4.6-1.1s2.8.8 4.6 1.1c2.5.4 4.8-1.1 4.8-3.8 0-3.8-4.6-8.6-9.4-8.6z"/></g>${on ? '<g fill="#fff" opacity=".55"><circle cx="6.6" cy="11.8" r="1"/><circle cx="11.8" cy="6.2" r="1.1"/><circle cx="18.2" cy="6.2" r="1.1"/><circle cx="23.4" cy="11.8" r="1"/></g>' : ""}</svg>`;
const paws = (n, s = 16) => [1,2,3,4,5].map((i) => paw(i <= n, s)).join("");

// ---------- 프로필 ----------
let profile = Object.assign({ name:"우리 아이", breed:"비숑 프리제", age:3, concerns:["건성"], allergies:[], avoid:[], using:[] }, ls.get("kb-profile", {}));
const avatar = (s = 44) => profile.photo ? `<img src="${profile.photo}" alt="" width="${s}" height="${s}" style="width:${s}px;height:${s}px;border-radius:16px;object-fit:cover;flex:none">` : dog(s);
const dogSummary = () => `${profile.breed} · ${profile.age}살 · ${profile.concerns.join(", ") || "고민 없음"}`;
async function saveProfile() {
  ls.set("kb-profile", profile);
  if (ONLINE && user) {
    const row = { user_id:user.id, dog_name:profile.name, breed:profile.breed, age:profile.age, concerns:profile.concerns, allergies:profile.allergies, avoid_ingredients:profile.avoid, updated_at:new Date().toISOString() };
    let { error } = await sb.from("profiles").upsert({ ...row, using_products:profile.using || [], photo:profile.photo || null });
    if (error) ({ error } = await sb.from("profiles").upsert(row)); // 04_profile_extras.sql 실행 전이면 기본 정보만 저장
    if (error) toast("프로필을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
  }
}
async function loadProfile() {
  if (!(ONLINE && user)) return;
  const { data } = await sb.from("profiles").select("*").eq("user_id", user.id).maybeSingle();
  if (data) Object.assign(profile, { name:data.dog_name, breed:data.breed || profile.breed, age:data.age ?? profile.age, concerns:data.concerns || [], allergies:data.allergies || [], avoid:data.avoid_ingredients || [], using:data.using_products || profile.using || [], photo:data.photo || profile.photo });
  if (!data?.photo && data && profile.photo === undefined) delete profile.photo;
  else await saveProfile(); // 처음 로그인: 이 기기에서 쓰던 프로필을 계정에 올려요
  ls.set("kb-profile", profile);
}

// ---------- 데이터 불러오기 ----------
async function loadSeed() {
  const d = await (await fetch("data/seed.json")).json();
  ING = d.ing; PRODS = d.prods;
}
async function loadOnline() {
  const [i, p, pi, pp, rv] = await Promise.all([
    sb.from("ingredients").select("*"),
    sb.from("products").select("*").order("created_at"),
    sb.from("product_ingredients").select("*").order("position"),
    sb.from("product_prices").select("*"),
    sb.from("reviews").select("product_id,rating")
  ]);
  const err = i.error || p.error || pi.error || pp.error;
  if (err) throw err;
  ING = {};
  for (const r of i.data) ING[r.id] = { ko:r.name_ko, en:r.name_en || "", alias:r.aliases || "", role:r.role || "기타", status:r.risk_grade || "등급 미정", level:r.evidence_level || "", src:r.source_url || "", why:r.risk_reason || "", purpose:r.purpose || "", cats:r.purpose_cats || [], alg:r.allergy_group || "", note:r.note || "" };
  PRODS = p.data.map((r) => ({ id:r.id, brand:r.brand, name:r.name, cat:r.category, vol:r.volume || "", price:r.ref_price, barcode:r.barcode || "", cls:r.classification || "", claims:r.claims || "", target:r.target || "", disc:r.disclosure || "공개", items:[], prices:[] }));
  const pm = Object.fromEntries(PRODS.map((x) => [x.id, x]));
  for (const r of pi.data) pm[r.product_id]?.items.push([r.ingredient_id, r.label_name]);
  for (const r of pp.data) pm[r.product_id]?.prices.push({ src:r.seller, price:r.price, date:r.checked_at || "", link:r.link || "" });
  RATINGS = {};
  for (const r of rv.data || []) (RATINGS[r.product_id] ||= []).push(r.rating);
}
function loadLocalReviews() {
  const all = ls.get("kb-reviews", {});
  REVIEWS = all; RATINGS = {};
  for (const [pid, arr] of Object.entries(all)) RATINGS[pid] = arr.map((r) => r.star);
}
async function loadReviews(pid) {
  if (!ONLINE) return;
  const { data } = await sb.from("reviews").select("*").eq("product_id", pid).order("created_at", { ascending:false });
  REVIEWS[pid] = (data || []).map((r) => ({ id:r.id, star:r.rating, a:r.answers || {}, text:r.body || "", date:r.created_at.slice(0,10).replaceAll("-","."), who:r.dog_summary || "", mine: user && r.user_id === user.id }));
  RATINGS[pid] = REVIEWS[pid].map((r) => r.star);
}

// ---------- 계산 ----------
function stats(p) {
  const roles = {}, risk = {}, cats = {}, avoid = [];
  for (const [id] of p.items) {
    const g = ING[id]; if (!g) continue;
    roles[g.role] = (roles[g.role] || 0) + 1;
    const r = STATUS[g.status] ? g.status : "등급 미정"; risk[r] = (risk[r] || 0) + 1;
    for (const c of g.cats || []) cats[c] = (cats[c] || 0) + 1;
    if (profile.avoid.includes(id)) avoid.push(id);
  }
  return { roles, risk, cats, avoid, n:p.items.length };
}
function fit(p) {
  const s = stats(p), G = p.items.map(([id]) => ({ id, g:ING[id] })).filter((x) => x.g), nm = (a) => a.map((x) => x.g.ko).join(", ");
  const avoid = [], caution = [], good = [], c = s.cats, C = profile.concerns, hasF = !!(s.roles["향료"] || s.roles["에센셜오일"]), n = (k) => c[k] || 0;
  const av = G.filter((x) => profile.avoid.includes(x.id)); if (av.length) avoid.push(`피하는 성분으로 등록한 ${nm(av)}`);
  for (const a of profile.allergies) { const h = G.filter((x) => x.g.alg === a); if (h.length) avoid.push(`${a} 알레르기: ${nm(h)}`); }
  const hi = G.filter((x) => x.g.status === "높은 위험"); if (hi.length) avoid.push(`높은 위험 성분: ${nm(hi)}`);
  const mid = G.filter((x) => x.g.status === "중간 위험"), midP = mid.filter((x) => x.g.role === "식물 추출물");
  if (C.includes("건성")) { if (n("피부 보습") + n("수분 증발 차단")) good.push(`건성 피부에 도움: 보습 성분 ${n("피부 보습")}개, 수분 증발 차단 성분 ${n("수분 증발 차단")}개`); if (hasF) caution.push("건성 피부: 향료가 들어 있어요"); if (n("세정") >= 5) caution.push(`건성 피부: 세정 성분이 ${n("세정")}개로 많아요`); }
  if (C.includes("지성")) { if (n("세정")) good.push(`지성 피부에 도움: 세정 성분 ${n("세정")}개`); if (n("수분 증발 차단") >= 4) caution.push(`지성 피부: 오일 성분이 ${n("수분 증발 차단")}개로 많아요`); }
  if (C.includes("가려움")) { if (n("수렴·진정")) good.push(`가려움에 도움: 수렴·진정 성분 ${n("수렴·진정")}개`); if (hasF) caution.push("가려움: 향료가 들어 있어요"); if (midP.length) caution.push(`가려움: 주의가 필요한 식물 추출물 ${midP.length}개 (${nm(midP)})`); }
  if (C.includes("알레르기")) { if (hasF) caution.push("알레르기 체질: 향료가 들어 있어요"); if ((s.roles["식물 추출물"] || 0) >= 5) caution.push(`알레르기 체질: 식물 추출물이 ${s.roles["식물 추출물"]}개로 많아요`); }
  if (C.includes("비듬")) { if (n("피부 보습")) good.push(`비듬에 도움: 보습 성분 ${n("피부 보습")}개`); if (n("세정") >= 5) caution.push(`비듬: 세정 성분이 ${n("세정")}개로 많아요`); }
  const lick = ["물티슈", "발바닥 밤", "영양제"].includes(p.cat);
  if (lick && mid.length) caution.push(`핥을 수 있는 제품이라 중간 위험 성분 ${mid.length}개도 주의해요 (${nm(mid)})`);
  else if (mid.length >= 3) caution.push(`중간 위험 성분이 ${mid.length}개 있어요 (${nm(mid)})`);
  const mg = {}, order = [];
  for (const t of caution) { const i = t.indexOf(": "); const k = i > 0 ? t.slice(i + 2) : t, who = i > 0 ? t.slice(0, i) : ""; if (!mg[k]) { mg[k] = []; order.push(k); } if (who) mg[k].push(who); }
  const caution2 = order.map((k) => mg[k].length ? `${k} (${mg[k].join("·")})` : k);
  if (partial(p)) caution2.unshift("주요 성분만 공개된 제품이라 정확하게 판정할 수 없어요");
  return { v: avoid.length ? "avoid" : partial(p) ? "unknown" : caution2.length ? "check" : "good", avoid, caution:caution2, good };
}
const avgRating = (pid) => { const a = RATINGS[pid] || []; return a.length ? (a.reduce((t, x) => t + x, 0) / a.length).toFixed(1) : null; };

// ---------- 공통 조각 ----------
function setTop(title, back) {
  $("#top").innerHTML = (back ? `<button class="back" aria-label="뒤로" id="backBtn">‹</button>` : "") + `<h1>${esc(title)}</h1>`;
  if (back) $("#backBtn").onclick = () => (history.length > 1 ? history.back() : (location.hash = "#home"));
}
const riskTag = (st) => { const s = STATUS[st] || STATUS["등급 미정"]; return `<span class="risk"><i class="dot" style="background:var(${s[0]})"></i>${s[1]}</span>`; };
const riskPill = (st) => { const s = STATUS[st] || STATUS["등급 미정"]; return `<span class="rpill"><i class="dot" style="background:var(${s[0]})"></i>${s[1]}</span>`; };
const minibar = (s) => `<div class="minibar">${RISKS.filter((r) => s.risk[r]).map((r) => `<i style="flex:${s.risk[r]};background:${riskVar(r)}"></i>`).join("")}</div>`;
const fitChip = (p) => { const f = fit(p), V = VERDICT[f.v]; return `<span class="fitchip"><i class="dot" style="background:var(${V[1]})"></i>${V[0]}</span>`; };
const ga = (n) => { const c = n.charCodeAt(n.length - 1); return n + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? "이가" : "가"); };
const usingList = () => (profile.using || []).map((id) => PRODS.find((p) => p.id === id)).filter(Boolean);
function usingSec(edit) {
  const L = usingList();
  if (!L.length && !edit) return "";
  const bad = L.filter((p) => fit(p).v === "avoid");
  return `<section class="sec"><h2>${esc(ga(profile.name))} 지금 쓰는 제품 <span>${L.length}개</span></h2>
    ${bad.length ? `<div class="note" style="margin-bottom:10px;background:color-mix(in srgb,var(--risk-high) 14%,var(--surface))"><span>!</span><span>${bad.map((p) => esc(p.name)).join(", ")}에 ${esc(profile.name)}에게 피하는 게 좋은 성분이 있어요.</span></div>` : ""}
    <div style="display:flex;flex-direction:column;gap:10px">${L.map((p) => edit ? `<div style="position:relative">${productCard(p)}<button class="chip" data-unuse="${p.id}" style="position:absolute;top:10px;right:10px">빼기</button></div>` : productCard(p)).join("") || '<span class="brand">아직 없어요. 제품 화면에서 \'지금 쓰는 중\'을 누르거나 아래에서 찾아 추가하세요.</span>'}</div></section>`;
}
const RANK = { good:0, check:1, avoid:2, unknown:3 };
const riskN = (p) => { const s = stats(p); return (s.risk["중간 위험"] || 0) + (s.risk["높은 위험"] || 0) * 3; };
function alternatives(p) {
  const v = fit(p).v; if (v === "good") return [];
  return PRODS.filter((x) => x.id !== p.id && x.cat === p.cat && !partial(x)).map((x) => ({ x, r:RANK[fit(x).v], n:riskN(x) }))
    .filter((o) => o.r < Math.min(RANK[v], 2)).sort((a, b) => a.r - b.r || a.n - b.n).slice(0, 3).map((o) => o.x);
}
function twins(p) {
  const A = new Set(p.items.map(([i]) => i)); if (A.size < 4 || partial(p)) return [];
  return PRODS.filter((x) => x.id !== p.id && !partial(x)).map((x) => {
    const B = new Set(x.items.map(([i]) => i));
    const only = [...B].filter((i) => !A.has(i)), miss = [...A].filter((i) => !B.has(i));
    return { x, d:only.length + miss.length, only, miss };
  }).filter((o) => o.d <= 2).sort((a, b) => a.d - b.d);
}
const nmList = (ids) => ids.map((i) => ING[i]?.ko || i).join(", ");
function productCard(p, plain) {
  const s = stats(p), avg = avgRating(p.id);
  return `<button class="${plain ? "" : "card "}pcard" data-go="#p-${p.id}">
    <div class="thumb">${thumb(p)}</div>
    <div class="pinfo"><div class="brand">${esc(p.brand)} · ${esc(p.cat)}</div>
    <div class="pname">${esc(p.name)}</div>
    <div class="price">${p.price ? `<b>${won(p.price)}</b> ` : ""}<small>${volOf(p) ? esc(volOf(p)) + " · " : ""}${p.price ? "참고 가격" : "가격 확인 중"}</small>${avg ? ` <small style="color:#D9706B">${paw(true, 14)} ${avg} (${RATINGS[p.id].length})</small>` : ""}</div>
    <div class="tags">${fitChip(p)}<span class="tag">성분 ${s.n}개</span>${(s.roles["향료"] || s.roles["에센셜오일"]) ? '<span class="tag">향료 포함</span>' : partial(p) ? '<span class="tag">주요 성분만 공개</span>' : '<span class="tag">무향</span>'}</div>
    ${minibar(s)}</div></button>`;
}
function bindGo(root = document) { root.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => (location.hash = b.dataset.go))); }
const ingRow = (id, extra = "") => { const g = ING[id]; return `<li><button class="irow" data-go="#i-${id}">${extra}<div class="ibody"><div class="iname">${esc(g.ko)}</div><div class="ipur">${esc(g.purpose || "")}</div></div>${riskTag(g.status)}</button></li>`; };

// ---------- 화면: 홈 ----------
let query = "";
function home() {
  $("#top").innerHTML = `<div class="brandrow" style="width:100%">${bean(36)}<div><div class="t">강낭콩</div><div class="s">우리 아이를 위한 발견</div></div><span class="mode">${ONLINE ? "베타" : "체험 모드"}</span></div>`;
  const q = query.trim().toLowerCase();
  let body;
  if (q) {
    const qd = q.replace(/\D/g, "");
    const pr = PRODS.filter((p) => (p.name + p.brand).toLowerCase().includes(q) || (qd.length >= 6 && p.barcode && p.barcode.includes(qd)));
    const ig = Object.entries(ING).filter(([, g]) => [g.ko, g.en, g.alias].join(" ").toLowerCase().includes(q));
    body = `<section class="sec"><h2>제품 <span>${pr.length}개</span></h2><div style="display:flex;flex-direction:column;gap:10px">${pr.map((p) => productCard(p)).join("") || `<div class="empty card">찾는 제품이 없어요<br><button class="btn ghost" style="margin-top:10px" id="reqFromSearch">제품 등록 요청하기</button></div>`}</div></section>
      <section class="sec"><h2>성분 <span>${ig.length}개</span></h2>${ig.length ? `<ul class="ilist">${ig.slice(0, 40).map(([id]) => ingRow(id)).join("")}</ul>` : '<div class="empty card">찾는 성분이 없어요</div>'}</section>`;
  } else {
    body = `<button class="card profile" data-go="#profile">${avatar(44)}<div style="min-width:0"><div class="who">${esc(profile.name)}</div><div class="meta">${esc(dogSummary())}${profile.allergies.length ? " · 알레르기 " + esc(profile.allergies.join(", ")) : ""}</div></div></button>
      ${usingSec()}
      <section class="sec"><h2>새로 등록된 제품 <span>${PRODS.length}개</span></h2><div style="display:flex;flex-direction:column;gap:10px">${PRODS.slice().reverse().map((p) => productCard(p)).join("")}</div></section>
      <div class="note"><span>ⓘ</span><span>위험 등급은 공개 자료로 매긴 강낭콩 1차 등급이고, 수의사 확인 전이에요. <a href="#rules" class="lnk">등급 기준</a></span></div>`;
  }
  $("#view").innerHTML = `<div class="wrap">
    <div style="display:flex;gap:8px"><label class="search" for="q"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="q" type="search" placeholder="제품명·성분·바코드 검색" value="${esc(query)}" autocomplete="off"></label>
    <button class="iconbtn" aria-label="바코드로 찾기" data-go="#scan"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2"/><path d="M8 8v8M11 8v8M14 8v8M17 8v8" stroke-width="1.5"/></svg></button></div>
    ${body}</div>`;
  bindGo();
  const inp = $("#q");
  inp.addEventListener("input", (e) => { query = e.target.value; const pos = e.target.selectionStart; home(); const n = $("#q"); n.focus(); try { n.setSelectionRange(pos, pos); } catch {} });
  const rq = $("#reqFromSearch"); if (rq) rq.onclick = () => { reqDraft.name = query; location.hash = "#request"; };
}

// ---------- 화면: 제품 상세 ----------
let roleFilter = "전체", showList = false;
async function product(id, refresh = true) {
  const p = pById(id); if (!p) return home();
  if (refresh && ONLINE && !REVIEWS[id]) loadReviews(id).then(() => { if (location.hash === "#p-" + id) product(id, false); });
  const s = stats(p); setTop(p.brand, true);
  const pcats = PURPOSES.filter(([c]) => s.cats[c]), pmax = Math.max(1, ...pcats.map(([c]) => s.cats[c]));
  const items = p.items.map(([iid, lab], k) => ({ iid, lab, k:k + 1, g:ING[iid] })).filter((x) => roleFilter === "전체" || (x.g?.cats || []).includes(roleFilter));
  const ppm = perVol(p, p.price), revs = REVIEWS[id] || [], f = fit(p), V = VERDICT[f.v];
  const grp = (t, arr, col) => arr.length ? `<div class="fitgrp" style="--dot:var(${col})"><b>${t}</b>${arr.map((x) => `<div>${esc(x)}</div>`).join("")}</div>` : "";
  $("#view").innerHTML = `<div class="wrap">
   <div class="hero"><div class="thumb">${thumb(p)}</div><div class="pinfo"><div class="brand">${esc(p.brand)} · ${esc(p.cat)}${volOf(p) ? " · " + esc(volOf(p)) : ""}</div><div class="pname">${esc(p.name)}</div>
    ${p.cls === "동물용 의약외품" ? `<span class="tag" style="align-self:flex-start;background:var(--review-soft);color:var(--review);font-weight:600">동물용 의약외품</span>` : ""}
    <div class="price"><b>${won(p.price)}</b>${ppm ? ` <small>100ml당 ${ppm.toLocaleString("ko-KR")}원</small>` : ""}</div></div></div>
   <div class="fitcard" style="border-color:var(${V[1]})"><div class="fithead">${avatar(40)}<div style="min-width:0"><div class="brand">${esc(profile.name)}에게는</div><div class="fitv"><i class="dot" style="width:12px;height:12px;background:var(${V[1]})"></i>${V[0]}</div></div></div>
    ${grp("피해야 할 점", f.avoid, "--risk-high")}${grp("주의할 점", f.caution, "--risk-mid")}${grp("도움이 되는 점", f.good, "--risk-low")}
    ${!f.avoid.length && !f.caution.length && !f.good.length ? `<div class="brand" style="font-size:13px">우리 아이 프로필에 피부 고민이나 알레르기를 등록하면 더 자세히 알려드려요.</div>` : ""}
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><span class="brand" style="font-size:12px">성분 기준 참고 정보예요. 피부 증상이 있으면 수의사와 상담하세요.</span><a href="#profile" class="lnk" style="font-size:12.5px">프로필 수정</a></div></div>
   <div class="facts"><button class="fact" id="allIng" style="cursor:pointer"><b>${s.n}</b><span>${partial(p) ? "공개 성분 보기" : "전성분 보기"} ›</span></button><div class="fact"><b>${s.roles["세정제"] || 0}</b><span>세정제</span></div><div class="fact"><b>${s.roles["보존료"] || 0}</b><span>보존료</span></div><div class="fact"><b>${(s.roles["향료"] || s.roles["에센셜오일"]) ? "있음" : partial(p) ? "모름" : "없음"}</b><span>향료</span></div></div>
   ${partial(p) ? `<div class="note" style="background:var(--warn-soft)"><span>!</span><span>이 제품은 전성분이 아니라 <b>주요 성분 ${s.n}개만</b> 공개돼 있어요. 아래 정보는 공개된 성분만으로 본 거예요.</span></div>` : ""}
   <section class="sec"><h2>${partial(p) ? "공개된 성분 구성" : "성분 구성"}</h2>
    <div class="rsum"><b>${s.n}개</b><span>중 ${(s.risk["중간 위험"] || 0) + (s.risk["높은 위험"] || 0)}개가 중간·높은 위험이에요</span></div>
    <div class="bar" role="img" aria-label="위험도 구성">${RISKS.filter((r) => s.risk[r]).map((r) => `<i style="flex:${s.risk[r]};background:${riskVar(r)}"></i>`).join("")}</div>
    <div class="rleg">${RISKS.map((r) => `<div><b>${s.risk[r] || 0}</b><span><i class="dot" style="width:8px;height:8px;background:${riskVar(r)}"></i>${r}</span></div>`).join("")}</div>
    <div class="note" style="margin-top:10px"><span>ⓘ</span><span>공개 자료로 매긴 강낭콩 1차 등급이에요. 수의사 확인 전이에요. <a href="#rules" class="lnk">등급 기준 보기</a></span></div></section>
   <section class="sec"><h2>목적별 성분</h2>
    ${pcats.map(([c, v]) => `<button class="prow" data-pc="${c}" aria-pressed="${c === roleFilter}"><span class="pl">${c}</span><span class="tr"><i style="width:${s.cats[c] / pmax * 100}%;background:var(${v})"></i></span><span class="pc">${s.cats[c]}</span></button>`).join("")}
    <div class="brand" style="margin-top:6px">한 성분이 여러 목적에 들어갈 수 있어요 · 일반 화장품 기준</div></section>
   ${p.claims ? `<section class="sec"><h2>이런 점에 초점을 맞췄어요</h2><div class="tags">${String(p.claims).split(",").map((c) => `<span class="tag" style="font-size:13px;padding:4px 10px">${esc(c.trim())}</span>`).join("")}</div></section>` : ""}
   <section class="sec" id="ingsec">${showList ? `<h2><span style="font-size:16px;font-weight:700;color:var(--ink)">전성분 ${s.n}개 <small style="font-weight:400;color:var(--muted);font-size:12.5px">라벨 표기 순서</small></span><button id="hideIng" class="chip" style="font-size:12.5px;padding:4px 12px">접기</button></h2>
    <div class="chips" style="margin-bottom:10px">${["전체", ...pcats.map((x) => x[0])].map((r) => `<button class="chip" aria-pressed="${r === roleFilter}" data-role="${r}">${r}${r === "전체" ? "" : " " + s.cats[r]}</button>`).join("")}</div>
    <ul class="ilist">${items.map((x) => `<li><button class="irow ${profile.avoid.includes(x.iid) ? "avoid" : ""}" data-go="#i-${x.iid}"><span class="ord">${x.k}</span><div class="ibody"><div class="iname">${esc(x.g?.ko || x.lab)}</div>${x.g?.purpose ? `<div class="ipur">${esc(x.g.purpose)}</div>` : ""}${x.g && x.lab && x.lab !== x.g.ko ? `<div class="ilabel">라벨 표기: ${esc(x.lab)}</div>` : ""}</div>${riskTag(x.g?.status)}</button></li>`).join("")}</ul>`
    : `<button class="btn ghost" id="allIng2">전성분 ${s.n}개 보기 ›</button>`}</section>
   ${(() => { const A = alternatives(p); return A.length ? `<section class="sec"><h2>대신 이런 제품은 어때요?</h2><div class="brand" style="margin:-4px 0 10px">같은 ${esc(p.cat)} 중에 ${esc(profile.name)}에게 더 잘 맞을 것 같은 제품이에요</div><div style="display:flex;flex-direction:column;gap:10px">${A.map((x) => productCard(x)).join("")}</div></section>` : ""; })()}
   ${(() => { const T = twins(p); return T.length ? `<section class="sec"><h2>성분이 같은 제품 <span>${T.length}개</span></h2><div class="brand" style="margin:-4px 0 10px">브랜드는 달라도 전성분이 같거나 거의 같아요. 가격을 비교해 보세요</div><div style="display:flex;flex-direction:column;gap:10px">${T.map((o) => `<div>${productCard(o.x)}<div class="brand" style="margin:6px 4px 0;font-size:12.5px">${o.d === 0 ? "전성분이 똑같아요" : `${o.d}개만 달라요${o.only.length ? ` · 이 제품에만: ${esc(nmList(o.only))}` : ""}${o.miss.length ? ` · 이 제품엔 없음: ${esc(nmList(o.miss))}` : ""}`}</div></div>`).join("")}</div></section>` : ""; })()}
   <section class="sec" id="revsec"><h2>리뷰 <span>${(RATINGS[id] || []).length}개</span></h2>
    ${revs.length ? `<div class="rsum"><b>${paw(true, 22)} ${avgRating(id)}</b><span>리뷰 ${revs.length}개 평균</span></div><div style="display:flex;flex-direction:column;gap:10px">${revs.map((r) => reviewCard(r, id)).join("")}</div>`
      : `<div class="card" style="padding:14px"><div style="font-weight:600">아직 리뷰가 없어요</div><div class="brand">써보셨다면 첫 리뷰를 남겨주세요</div></div>`}
    <button class="btn" style="margin-top:12px" data-go="#r-${id}">리뷰 쓰기</button>
    ${ONLINE ? "" : '<div class="brand" style="margin-top:6px;text-align:center">체험 모드라 리뷰는 이 기기에만 저장돼요</div>'}</section>
   <button class="btn ${(profile.using || []).includes(id) ? "ghost" : ""}" id="useBtn">${(profile.using || []).includes(id) ? `✓ ${esc(ga(profile.name))} 쓰는 중 · 해제` : `${esc(ga(profile.name))} 지금 쓰는 중`}</button>
   <button class="btn ghost" id="toCompare">다른 제품과 비교하기</button>
  </div>`;
  bindGo();
  const showAll = () => { roleFilter = "전체"; showList = true; product(id, false); document.getElementById("ingsec")?.scrollIntoView({ block:"start" }); scrollBy(0, -70); };
  $("#allIng").onclick = showAll; const a2 = $("#allIng2"); if (a2) a2.onclick = showAll;
  const hd = $("#hideIng"); if (hd) hd.onclick = () => { showList = false; roleFilter = "전체"; const y = scrollY; product(id, false); scrollTo(0, y); };
  document.querySelectorAll("[data-role]").forEach((b) => (b.onclick = () => { roleFilter = b.dataset.role; const y = scrollY; product(id, false); scrollTo(0, y); }));
  document.querySelectorAll("[data-pc]").forEach((b) => (b.onclick = () => { roleFilter = roleFilter === b.dataset.pc ? "전체" : b.dataset.pc; showList = true; product(id, false); const l = document.querySelector(".ilist"); if (l) { l.scrollIntoView({ block:"start" }); scrollBy(0, -130); } }));
  document.querySelectorAll("[data-delrev]").forEach((b) => (b.onclick = () => deleteReview(b, id)));
  $("#useBtn").onclick = () => { const u = profile.using || (profile.using = []); const on = u.includes(id); profile.using = on ? u.filter((x) => x !== id) : [...u, id]; saveProfile(); toast(on ? "쓰는 제품에서 뺐어요." : "우리 아이가 쓰는 제품에 담았어요."); const y = scrollY; product(id, false); scrollTo(0, y); };
  $("#toCompare").onclick = () => { cmpSel = [id, cmpSel.find((x) => x !== id) || PRODS.find((x) => x.id !== id)?.id]; location.hash = "#compare"; };
}

// ---------- 리뷰 ----------
function reviewCard(r, pid) {
  const pc = PRODS.find((x) => x.id === pid)?.cat, qs = RQ[pc] || RQ["샴푸"];
  return `<div class="card" style="padding:14px;display:flex;flex-direction:column;gap:8px">
   <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span style="display:inline-flex;gap:2px" aria-label="${r.star}점">${paws(r.star)}</span><span class="brand">${esc(r.date)}</span></div>
   <div class="brand">${esc(r.who)}</div>
   <div class="tags">${qs.filter((q) => r.a[q[0]]).map((q) => `<span class="tag">${q[1]} · ${esc(r.a[q[0]])}</span>`).join("")}</div>
   ${r.text ? `<p style="margin:0;font-size:14px;white-space:pre-wrap">${esc(r.text)}</p>` : ""}
   ${(!ONLINE || r.mine) ? `<button class="chip" style="align-self:flex-end;font-size:12px" data-delrev="${r.id}">삭제</button>` : ""}</div>`;
}
async function deleteReview(b, pid) {
  if (b.dataset.confirm !== "1") { b.dataset.confirm = "1"; b.textContent = "한 번 더 누르면 삭제"; return; }
  if (ONLINE) {
    const { error } = await sb.from("reviews").delete().eq("id", b.dataset.delrev);
    if (error) return toast("리뷰를 지우지 못했어요.");
    await loadReviews(pid);
  } else {
    REVIEWS[pid] = (REVIEWS[pid] || []).filter((r) => String(r.id) !== b.dataset.delrev); ls.set("kb-reviews", REVIEWS); loadLocalReviews();
  }
  const y = scrollY; product(pid, false); scrollTo(0, y); toast("리뷰를 지웠어요.");
}
let draft = null;
function reviewForm(pid) {
  const p = pById(pid); if (!p) return home();
  setTop("리뷰 쓰기", true);
  if (ONLINE && !user) { $("#view").innerHTML = `<div class="wrap">${loginBox("리뷰를 남기려면 로그인이 필요해요.")}</div>`; bindLogin(); return; }
  if (!draft || draft.pid !== pid) draft = { pid, star:0, a:{}, text:"" };
  const qs = RQ[p.cat] || RQ["샴푸"], ok = draft.star > 0 && qs.every((q) => draft.a[q[0]]);
  $("#view").innerHTML = `<div class="wrap">
   <div class="card" style="padding:12px;display:flex;gap:12px;align-items:center"><div class="thumb" style="width:52px;height:64px">${thumb(p)}</div><div class="pinfo"><div class="brand">${esc(p.brand)}</div><div class="pname" style="font-size:14px">${esc(p.name)}</div></div></div>
   <div class="card profile" style="cursor:default">${avatar(40)}<div style="min-width:0"><div class="who" style="font-size:14px">${esc(profile.name)}의 리뷰</div><div class="meta">${esc(dogSummary())}</div></div></div>
   <section class="sec" style="text-align:center"><h2 style="justify-content:center">이 제품 어떠셨나요?</h2><div style="display:flex;gap:4px;justify-content:center">${[1,2,3,4,5].map((n) => `<button data-star="${n}" aria-label="${n}점" style="border:0;background:none;padding:2px;line-height:0;cursor:pointer">${paw(n <= draft.star, 46)}</button>`).join("")}</div>
    <div style="margin-top:6px;font-size:14px;font-weight:600;color:${draft.star ? "#D9706B" : "var(--muted)"}">${draft.star ? RATE[draft.star] : "발바닥을 눌러 알려주세요"}</div></section>
   ${qs.map(([k, t, opts]) => `<section class="sec"><h2>${t}</h2><div class="chips">${opts.map((o) => `<button class="chip" data-q="${k}" data-v="${o}" aria-pressed="${draft.a[k] === o}">${o}</button>`).join("")}</div></section>`).join("")}
   <section class="sec"><h2>하고 싶은 말 <span>선택</span></h2><textarea id="rtext" rows="4" maxlength="500" placeholder="예: 향이 은은하고 헹굼이 빨라요. 목욕 후 긁는 게 줄었어요.">${esc(draft.text)}</textarea></section>
   <button class="btn" id="rsave" ${ok ? "" : "disabled"}>리뷰 저장</button>
   <div class="brand" style="text-align:center">${ok ? (ONLINE ? "다른 보호자들도 이 리뷰를 볼 수 있어요" : "체험 모드라 이 기기에만 저장돼요") : "별점과 모든 항목을 골라주세요"}</div></div>`;
  const keep = () => { const t = $("#rtext"); if (t) draft.text = t.value; };
  document.querySelectorAll("[data-star]").forEach((b) => (b.onclick = () => { keep(); draft.star = +b.dataset.star; const y = scrollY; reviewForm(pid); scrollTo(0, y); }));
  document.querySelectorAll("[data-q]").forEach((b) => (b.onclick = () => { keep(); draft.a[b.dataset.q] = b.dataset.v; const y = scrollY; reviewForm(pid); scrollTo(0, y); }));
  $("#rtext").oninput = (e) => (draft.text = e.target.value);
  $("#rsave").onclick = async () => {
    if (!ok) return; keep(); $("#rsave").disabled = true;
    if (ONLINE) {
      const { error } = await sb.from("reviews").insert({ product_id:pid, rating:draft.star, answers:draft.a, body:draft.text.trim() || null, dog_summary:dogSummary() });
      if (error) { $("#rsave").disabled = false; return toast("리뷰를 저장하지 못했어요. 잠시 후 다시 시도해 주세요."); }
      await loadReviews(pid);
    } else {
      (REVIEWS[pid] ||= []).unshift({ id:Date.now().toString(36), star:draft.star, a:draft.a, text:draft.text.trim(), date:today(), who:dogSummary() });
      ls.set("kb-reviews", REVIEWS); loadLocalReviews();
    }
    draft = null; toast("리뷰를 저장했어요."); location.hash = "#p-" + pid;
    setTimeout(() => document.getElementById("revsec")?.scrollIntoView({ block:"start" }), 80);
  };
}

// ---------- 화면: 성분 상세 ----------
function ingredient(id) {
  const g = ING[id]; if (!g) return home();
  setTop("성분 정보", true);
  const uses = PRODS.map((p) => ({ p, k:p.items.findIndex((x) => x[0] === id) })).filter((x) => x.k >= 0);
  const st = STATUS[g.status] || STATUS["등급 미정"], on = profile.avoid.includes(id);
  const q = (g.note || "").includes("수의사 질문") ? g.note.split("수의사 질문:")[1].trim() : "";
  $("#view").innerHTML = `<div class="wrap">
   <div><span class="rtag" style="margin-bottom:6px"><i class="dot" style="width:8px;height:8px;border-radius:2px;background:${roleColor(g.role)}"></i>${esc(g.role)}</span><h2 class="big">${esc(g.ko)}</h2><div class="en">${esc(g.en)}</div></div>
   <div class="card" style="padding:14px;display:flex;flex-direction:column;gap:8px"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b style="font-size:14px">위험 등급</b>${riskPill(g.status)}</div>
    <div class="brand" style="font-size:13px">${esc(g.why || st[2])}</div>
    ${g.src ? `<a class="lnk" href="${esc(g.src)}" target="_blank" rel="noopener" style="font-size:13px">근거 자료 보기 ↗</a>` : ""}
    ${q ? `<div class="alert" style="font-size:13px">검토 예정 질문: ${esc(q)}</div>` : ""}
    <div class="brand" style="font-size:12px">강낭콩 1차 등급 · 수의사 확인 전 · <a href="#rules" class="lnk">등급 기준</a></div></div>
   ${g.purpose ? `<section class="sec"><h2>배합 목적 <span>일반 화장품 기준</span></h2><div class="tags">${g.purpose.split(",").map((t) => `<span class="tag ptag">${esc(t.trim())}</span>`).join("")}</div>${(g.cats || []).length ? `<div class="brand" style="margin-top:8px">목적 분류: ${g.cats.map(esc).join(" · ")}</div>` : ""}</section>` : ""}
   <section class="sec"><h2>어떤 역할의 성분이에요?</h2><p style="margin:0">${ROLE_DESC[g.role] || ""}</p></section>
   <dl class="kv"><dt>다른 이름</dt><dd>${esc(g.alias) || "없음"}</dd><dt>영문 이름</dt><dd>${esc(g.en)}</dd>${g.alg ? `<dt>알레르기 묶음</dt><dd>${esc(g.alg)}</dd>` : ""}</dl>
   <button class="btn ${on ? "ghost" : ""}" id="av">${on ? "피하는 성분에서 빼기" : "우리 아이가 피하는 성분으로 등록"}</button>
   <section class="sec"><h2>이 성분이 들어간 제품 <span>${uses.length}개</span></h2><div style="display:flex;flex-direction:column;gap:10px">${uses.map(({ p, k }) => `<div><div class="brand" style="margin:4px 0 6px">전성분 ${p.items.length}개 중 ${k + 1}번째</div>${productCard(p)}</div>`).join("")}</div></section>
  </div>`;
  bindGo();
  $("#av").onclick = async () => { profile.avoid = on ? profile.avoid.filter((x) => x !== id) : [...profile.avoid, id]; await saveProfile(); ingredient(id); toast(on ? "피하는 성분에서 뺐어요." : "피하는 성분으로 등록했어요."); };
}

// ---------- 화면: 카테고리 ----------
let catSel = "샴푸", catSort = "new";
function category() {
  setTop("카테고리", false);
  const ready = (c) => PRODS.some((p) => p.cat === c);
  let list = PRODS.filter((p) => p.cat === catSel);
  const pv = (p) => perVol(p, p.price) || 1e9;
  if (catSort === "price") list = list.slice().sort((a, b) => pv(a) - pv(b));
  else if (catSort === "few") list = list.slice().sort((a, b) => a.items.length - b.items.length);
  else list = list.slice().reverse();
  $("#view").innerHTML = `<div class="wrap">
   <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px">${CATS.map(([c, ic]) => { const ok = ready(c); return `<button class="cat" data-cat="${c}" ${ok ? "" : "disabled"} aria-pressed="${c === catSel}"><svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">${ic}</svg><span>${c}</span><small>${ok ? PRODS.filter((p) => p.cat === c).length + "개" : c === "사료" ? "추후" : "준비 중"}</small></button>`; }).join("")}</div>
   <section class="sec"><h2>${catSel} <span>${list.length}개</span></h2>
    <div class="chips" style="margin-bottom:10px">${[["new","최근 등록순"],["price","100ml당 가격순"],["few","성분 적은순"]].map(([k, t]) => `<button class="chip" data-sort="${k}" aria-pressed="${k === catSort}">${t}</button>`).join("")}</div>
    <div style="display:flex;flex-direction:column;gap:10px">${list.map((p) => productCard(p)).join("")}</div></section></div>`;
  bindGo();
  document.querySelectorAll("[data-cat]").forEach((b) => (b.onclick = () => { catSel = b.dataset.cat; category(); }));
  document.querySelectorAll("[data-sort]").forEach((b) => (b.onclick = () => { catSort = b.dataset.sort; category(); }));
}

// ---------- 화면: 쇼핑 ----------
let shopSort = "ppm";
function priceList(p) {
  const L = (p.prices?.length ? p.prices : [{ src:"", price:p.price }]).filter((x) => x.price).slice().sort((a, b) => a.price - b.price);
  const v = parseInt(p.vol) || 0;
  return `<div style="border-top:1px solid var(--line);background:var(--sunk);padding:10px 12px;display:flex;flex-direction:column;gap:8px">
    <div class="brand" style="display:flex;justify-content:space-between"><span>판매처 ${L.length}곳 가격 비교</span>${v && L[0] ? `<span>최저 100ml당 ${Math.round(L[0].price / v * 100).toLocaleString("ko-KR")}원</span>` : ""}</div>
    ${L.map((x, i) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><div style="min-width:0;display:flex;align-items:center;gap:6px;flex-wrap:wrap"><span style="font-size:13.5px;font-weight:500">${esc(x.src && x.src !== "확인 필요" ? x.src : "판매처")}</span>${i === 0 && L.length > 1 ? '<span class="pill ok">최저가</span>' : ""}</div><div style="display:flex;align-items:center;gap:8px;flex:none"><b style="font-variant-numeric:tabular-nums">${Number(x.price).toLocaleString("ko-KR")}원</b>${x.link ? `<a class="chip" href="${esc(x.link)}" target="_blank" rel="noopener sponsored">보기</a>` : '<button class="chip" disabled>보기</button>'}</div></div>`).join("")}
    ${L.length < 2 ? '<div class="brand" style="font-size:12px">다른 판매처 가격을 모으는 중이에요</div>' : ""}</div>`;
}
function shop() {
  setTop("쇼핑", false);
  const pv = (p) => perVol(p, p.price) || 1e9;
  const list = PRODS.filter((p) => p.price).slice().sort((a, b) => (shopSort === "ppm" ? pv(a) - pv(b) : a.price - b.price));
  $("#view").innerHTML = `<div class="wrap">
   <div class="note"><span>ⓘ</span><span>가격은 판매처마다 달라요. 확인한 날짜 기준의 참고 가격이에요.<br>구매 링크는 제휴 링크라, 이 링크로 구매하면 강낭콩이 수수료를 받을 수 있어요. 성분 정보와 평가는 판매와 상관없이 만들어져요.</span></div>
   <div class="chips">${[["ppm","100ml당 가격 낮은순"],["price","가격 낮은순"]].map(([k, t]) => `<button class="chip" data-ss="${k}" aria-pressed="${k === shopSort}">${t}</button>`).join("")}</div>
   <div style="display:flex;flex-direction:column;gap:14px">${list.map((p) => `<div class="card" style="overflow:hidden">${productCard(p, true)}${priceList(p)}</div>`).join("")}</div>
   <button class="btn ghost" data-go="#compare">두 제품 성분 비교하기</button></div>`;
  bindGo();
  document.querySelectorAll("[data-ss]").forEach((b) => (b.onclick = () => { shopSort = b.dataset.ss; shop(); }));
}

// ---------- 화면: 비교 ----------
let cmpSel = [];
function compare() {
  setTop("제품 비교", true);
  if (!cmpSel[0]) cmpSel = [PRODS[0]?.id, PRODS[1]?.id];
  const [a, b] = cmpSel.map(pById);
  const opts = (sel) => PRODS.map((p) => `<option value="${p.id}" ${p.id === sel ? "selected" : ""}>${esc(p.brand + " " + p.name)}</option>`).join("");
  let res = `<div class="empty card">서로 다른 두 제품을 골라주세요</div>`;
  if (a && b && a !== b) {
    const A = new Set(a.items.map((x) => x[0])), B = new Set(b.items.map((x) => x[0]));
    const both = [...A].filter((x) => B.has(x)), oa = [...A].filter((x) => !B.has(x)), ob = [...B].filter((x) => !A.has(x));
    const li = (arr) => `<ul class="ilist">${arr.map((id) => ingRow(id)).join("")}</ul>`;
    const ppm = (p) => { const v = perVol(p, p.price); return v ? v.toLocaleString("ko-KR") + "원" : "-"; };
    res = `<div class="card" style="padding:12px"><dl class="kv" style="grid-template-columns:80px 1fr 1fr"><dt></dt><dd><b>A</b></dd><dd><b>B</b></dd>
      <dt>참고 가격</dt><dd>${won(a.price)}</dd><dd>${won(b.price)}</dd><dt>100ml당</dt><dd>${ppm(a)}</dd><dd>${ppm(b)}</dd>
      <dt>전성분</dt><dd>${a.items.length}개</dd><dd>${b.items.length}개</dd><dt>판정</dt><dd>${fitChip(a)}</dd><dd>${fitChip(b)}</dd></dl></div>
     <div class="vs"><div class="fact"><b>${both.length}</b><span>같은 성분</span></div><div class="fact"><b>${oa.length}</b><span>A에만</span></div><div class="fact"><b>${ob.length}</b><span>B에만</span></div></div>
     <section class="sec"><h2>A에만 있는 성분 <span>${oa.length}개</span></h2>${li(oa)}</section>
     <section class="sec"><h2>B에만 있는 성분 <span>${ob.length}개</span></h2>${li(ob)}</section>
     <section class="sec"><h2>같은 성분 <span>${both.length}개</span></h2>${li(both)}</section>`;
  }
  $("#view").innerHTML = `<div class="wrap"><div class="cmp"><div class="field"><label for="ca">A</label><select id="ca">${opts(cmpSel[0])}</select></div><div class="field"><label for="cb">B</label><select id="cb">${opts(cmpSel[1])}</select></div></div>${res}</div>`;
  bindGo();
  $("#ca").onchange = (e) => { cmpSel[0] = e.target.value; compare(); };
  $("#cb").onchange = (e) => { cmpSel[1] = e.target.value; compare(); };
}

// ---------- 로그인 ----------
function loginBox(msg) {
  return `<div class="card" style="padding:16px;display:flex;flex-direction:column;gap:10px">
    <b>${esc(msg || "로그인하면 프로필과 리뷰가 계정에 저장돼요.")}</b>
    <div class="brand">이메일로 로그인 링크를 보내드려요. 비밀번호는 필요 없어요.</div>
    <div class="field"><label for="email">이메일</label><input id="email" type="email" inputmode="email" autocomplete="email" placeholder="name@example.com"></div>
    <button class="btn" id="sendLink">로그인 링크 받기</button><div id="loginMsg" class="brand"></div></div>`;
}
function bindLogin() {
  const b = $("#sendLink"); if (!b) return;
  b.onclick = async () => {
    const email = $("#email").value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) { $("#loginMsg").textContent = "이메일 주소를 다시 확인해 주세요."; return; }
    b.disabled = true;
    const { error } = await sb.auth.signInWithOtp({ email, options:{ emailRedirectTo: location.origin + location.pathname } });
    b.disabled = false;
    $("#loginMsg").textContent = error ? "링크를 보내지 못했어요. 잠시 후 다시 시도해 주세요." : `${email}로 로그인 링크를 보냈어요. 메일의 링크를 이 기기에서 열어주세요.`;
  };
}

// ---------- 화면: 우리 아이 ----------
let avq = "", usq = "";
function profileView() {
  setTop("우리 아이", false);
  const uq = usq.trim().toLowerCase(), ucand = uq ? PRODS.filter((p) => !(profile.using || []).includes(p.id) && (p.brand + " " + p.name).toLowerCase().includes(uq)).slice(0, 8) : [];
  const cand = avq.trim() ? Object.entries(ING).filter(([id, g]) => !profile.avoid.includes(id) && [g.ko, g.en, g.alias].join(" ").toLowerCase().includes(avq.trim().toLowerCase())).slice(0, 8) : [];
  const account = !ONLINE ? `<div class="note"><span>ⓘ</span><span>체험 모드예요. 프로필과 리뷰는 이 기기에만 저장돼요.${window.__kbError ? `<br><small>연결 오류: ${esc(window.__kbError)}</small>` : ""}</span></div>`
    : user ? `<div class="card" style="padding:12px;display:flex;justify-content:space-between;align-items:center;gap:10px"><div style="min-width:0"><div class="brand">로그인됨</div><div style="font-size:14px;overflow-wrap:anywhere">${esc(user.email)}</div></div><button class="chip" id="logout">로그아웃</button></div>`
    : loginBox();
  $("#view").innerHTML = `<div class="wrap">
   ${account}
   <div style="display:flex;align-items:center;gap:14px"><label for="ph" style="position:relative;cursor:pointer;flex:none" title="사진 바꾸기">${avatar(72)}<span style="position:absolute;right:-6px;bottom:-6px;background:var(--ink);color:var(--surface);border-radius:999px;font-size:11px;padding:2px 7px;border:2px solid var(--surface)">사진</span></label><input id="ph" type="file" accept="image/*" hidden>
    <div style="min-width:0"><div class="big" style="font-size:22px">${esc(profile.name)}</div><div class="brand">사진을 눌러 우리 아이 사진으로 바꿀 수 있어요</div>${profile.photo ? '<button class="chip" id="phrm" style="margin-top:6px">기본 아이콘으로</button>' : ""}</div></div>
   <div class="field"><label for="pn">이름</label><input id="pn" type="text" value="${esc(profile.name)}"></div>
   <div class="cmp"><div class="field"><label for="pb">견종</label><select id="pb">${BREEDS.map((b) => `<option ${b === profile.breed ? "selected" : ""}>${b}</option>`).join("")}</select></div><div class="field"><label for="pa">나이 (살)</label><input id="pa" type="number" min="0" max="25" value="${profile.age}"></div></div>
   <section class="sec"><h2>피부·털 고민 <span>여러 개 선택</span></h2><div class="chips">${CONCERNS.map((c) => `<button class="chip" data-c="${c}" aria-pressed="${profile.concerns.includes(c)}">${c}</button>`).join("")}</div></section>
   <section class="sec"><h2>알레르기·민감 반응 <span>여러 개 선택</span></h2><div class="chips">${ALLERGY.map((a) => `<button class="chip" data-al="${a}" aria-pressed="${profile.allergies.includes(a)}">${a}</button>`).join("")}</div><div class="brand" style="margin-top:6px">고르면 해당 성분이 들어간 제품은 '피하는 게 좋아요'로 표시돼요</div></section>
   ${usingSec(true)}
   <label class="search" for="usq" style="margin-top:-6px"><input id="usq" type="search" placeholder="쓰는 제품 찾기: 브랜드나 제품명" value="${esc(usq)}" autocomplete="off"></label>
   ${ucand.length ? `<ul class="ilist" style="margin-top:-6px">${ucand.map((p) => `<li><button class="irow" data-use="${p.id}"><div class="ibody"><div class="iname">${esc(p.brand)} ${esc(p.name)}</div><div class="ilabel">${esc(p.cat)}</div></div><span class="rtag">+ 추가</span></button></li>`).join("")}</ul>` : ""}
   <section class="sec"><h2>피하는 성분 <span>${profile.avoid.length}개</span></h2>
    <div class="chips" style="margin-bottom:10px">${profile.avoid.map((id) => `<button class="chip" data-rm="${id}" aria-pressed="true">${esc(ING[id]?.ko || id)} ✕</button>`).join("") || '<span class="brand">아직 없어요. 성분을 검색해서 추가하면 제품에서 바로 표시돼요.</span>'}</div>
    <label class="search" for="avq"><input id="avq" type="search" placeholder="예: 향료, 코카마이드" value="${esc(avq)}" autocomplete="off"></label>
    ${cand.length ? `<ul class="ilist" style="margin-top:8px">${cand.map(([id, g]) => `<li><button class="irow" data-add="${id}"><div class="ibody"><div class="iname">${esc(g.ko)}</div><div class="ilabel">${esc(g.alias || g.en)}</div></div><span class="rtag">추가 ＋</span></button></li>`).join("")}</ul>` : ""}</section>
   <a class="btn ghost" href="#request">제품 등록 요청 · 내 요청 보기</a>
   <p class="foot"><a href="#rules" class="lnk">등급 기준</a></p></div>`;
  bindLogin();
  const lo = $("#logout"); if (lo) lo.onclick = async () => { await sb.auth.signOut(); toast("로그아웃했어요."); };
  const rerender = () => { const y = scrollY; profileView(); scrollTo(0, y); };
  $("#ph").onchange = (e) => { const f = e.target.files[0]; if (!f) return; resizeImage(f, 240, true).then((url) => { profile.photo = url; ls.set("kb-profile", profile); rerender(); }); };
  const rm = $("#phrm"); if (rm) rm.onclick = () => { delete profile.photo; ls.set("kb-profile", profile); rerender(); };
  $("#pn").onchange = (e) => { profile.name = e.target.value.trim() || "우리 아이"; saveProfile(); rerender(); };
  $("#pb").onchange = (e) => { profile.breed = e.target.value; saveProfile(); };
  $("#pa").onchange = (e) => { profile.age = Math.max(0, parseInt(e.target.value) || 0); saveProfile(); };
  document.querySelectorAll("[data-c]").forEach((b) => (b.onclick = () => { const c = b.dataset.c; profile.concerns = profile.concerns.includes(c) ? profile.concerns.filter((x) => x !== c) : [...profile.concerns, c]; saveProfile(); rerender(); }));
  document.querySelectorAll("[data-al]").forEach((b) => (b.onclick = () => { const a = b.dataset.al; profile.allergies = profile.allergies.includes(a) ? profile.allergies.filter((x) => x !== a) : [...profile.allergies, a]; saveProfile(); rerender(); }));
  document.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => { profile.avoid = profile.avoid.filter((x) => x !== b.dataset.rm); saveProfile(); rerender(); }));
  document.querySelectorAll("[data-add]").forEach((b) => (b.onclick = () => { profile.avoid.push(b.dataset.add); avq = ""; saveProfile(); rerender(); }));
  document.querySelectorAll("[data-use]").forEach((b) => (b.onclick = () => { profile.using = [...(profile.using || []), b.dataset.use]; usq = ""; saveProfile(); rerender(); }));
  document.querySelectorAll("[data-unuse]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); profile.using = (profile.using || []).filter((x) => x !== b.dataset.unuse); saveProfile(); rerender(); }));
  $("#usq").addEventListener("input", (e) => { usq = e.target.value; const pos = e.target.selectionStart; rerender(); const n = $("#usq"); n.focus(); try { n.setSelectionRange(pos, pos); } catch {} });
  $("#avq").addEventListener("input", (e) => { avq = e.target.value; const pos = e.target.selectionStart; rerender(); const n = $("#avq"); n.focus(); try { n.setSelectionRange(pos, pos); } catch {} });
}
function resizeImage(file, max, square) {
  return new Promise((res) => {
    const r = new FileReader();
    r.onload = () => { const im = new Image(); im.onload = () => {
      const c = document.createElement("canvas");
      if (square) { const m = Math.min(im.width, im.height); c.width = c.height = max; c.getContext("2d").drawImage(im, (im.width - m) / 2, (im.height - m) / 2, m, m, 0, 0, max, max); }
      else { const k = Math.min(1, max / Math.max(im.width, im.height)); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); }
      res(c.toDataURL("image/jpeg", 0.85)); }; im.src = r.result; };
    r.readAsDataURL(file);
  });
}

// ---------- 화면: 바코드 ----------
let scanner = null;
async function stopScanner() { if (scanner) { try { await scanner.stop(); } catch {} try { scanner.clear(); } catch {} scanner = null; } }
function findBarcode(code) {
  const v = String(code).replace(/\D/g, "");
  const p = PRODS.find((x) => x.barcode && x.barcode === v);
  if (p) { location.hash = "#p-" + p.id; return; }
  reqDraft.barcode = v;
  $("#bcres").innerHTML = `<div class="card" style="padding:14px;display:flex;flex-direction:column;gap:8px"><b>아직 등록되지 않은 제품이에요</b><div class="brand">바코드 ${esc(v)} · 전성분 사진을 보내주시면 성분을 분석해서 등록해 드릴게요.</div><a class="btn ghost" href="#request">제품 등록 요청하기</a></div>`;
}
function scan() {
  setTop("바코드로 찾기", true);
  const nb = PRODS.filter((p) => p.barcode).length;
  $("#view").innerHTML = `<div class="wrap">
   <div id="reader" class="scanbox" hidden></div>
   <button class="btn" id="camBtn">카메라로 바코드 찍기</button>
   <div class="field"><label for="bc">또는 바코드 아래 숫자 입력</label><div style="display:flex;gap:8px"><input id="bc" type="text" inputmode="numeric" placeholder="예: 8801234567890" value="${esc(reqDraft.barcode)}"><button class="btn ghost" id="bcgo" style="width:auto;flex:none">찾기</button></div></div>
   <div id="bcres"></div>
   <div class="brand" style="text-align:center">바코드가 등록된 제품 ${nb}개 · 제품을 늘리면서 바코드도 함께 모으는 중이에요</div></div>`;
  $("#bcgo").onclick = () => findBarcode($("#bc").value);
  $("#bc").addEventListener("keydown", (e) => { if (e.key === "Enter") findBarcode(e.target.value); });
  $("#camBtn").onclick = async () => {
    if (!window.Html5Qrcode) return toast("카메라 기능을 불러오지 못했어요. 숫자로 입력해 주세요.");
    const box = $("#reader"); box.hidden = false; $("#camBtn").hidden = true;
    scanner = new Html5Qrcode("reader");
    try {
      await scanner.start({ facingMode:"environment" }, { fps:10, qrbox:{ width:260, height:140 } }, async (text) => { await stopScanner(); box.hidden = true; $("#camBtn").hidden = false; $("#bc").value = text; findBarcode(text); }, () => {});
    } catch {
      box.hidden = true; $("#camBtn").hidden = false; toast("카메라를 열 수 없어요. 권한을 허용하거나 숫자로 입력해 주세요.");
    }
  };
}

// ---------- 화면: 제품 등록 요청 ----------
let reqDraft = { name:"", brand:"", barcode:"", memo:"", files:[] };
async function loadMyRequests() {
  if (ONLINE && user) { const { data } = await sb.from("product_requests").select("*").order("created_at", { ascending:false }); MY_REQS = (data || []).map((r) => ({ name:r.name, brand:r.brand, barcode:r.barcode, photos:(r.photo_paths || []).length, status:r.status, date:r.created_at.slice(0,10).replaceAll("-",".") })); }
  else if (!ONLINE) MY_REQS = ls.get("kb-requests", []);
}
async function request() {
  setTop("제품 등록 요청", true);
  if (ONLINE && !user) { $("#view").innerHTML = `<div class="wrap">${loginBox("등록 요청을 보내려면 로그인이 필요해요.")}</div>`; bindLogin(); return; }
  await loadMyRequests();
  $("#view").innerHTML = `<div class="wrap">
   <div class="brand">찾는 제품이 없나요? 아래 정보를 보내주시면 성분을 분석해서 등록해 드릴게요.</div>
   <div class="field"><label for="rqn">제품명</label><input id="rqn" type="text" placeholder="예: 저자극 보습 샴푸 500ml" value="${esc(reqDraft.name)}"></div>
   <div class="field"><label for="rqb">브랜드</label><input id="rqb" type="text" value="${esc(reqDraft.brand)}"></div>
   <div class="field"><label for="rqc">바코드 번호 (선택)</label><input id="rqc" type="text" inputmode="numeric" value="${esc(reqDraft.barcode)}"></div>
   <div class="field"><label for="rqp">전성분 사진</label><input id="rqp" type="file" accept="image/*" multiple style="font-size:13px"><div class="brand" id="rqpn">${reqDraft.files.length ? `사진 ${reqDraft.files.length}장 선택됨` : "라벨 뒷면의 전성분이 잘 보이게 찍어주세요"}</div></div>
   <div class="field"><label for="rqm">메모 (선택)</label><input id="rqm" type="text" placeholder="예: 쿠팡에서 샀어요" value="${esc(reqDraft.memo)}"></div>
   <button class="btn" id="rqsave">요청 보내기</button><div id="rqmsg"></div>
   ${MY_REQS.length ? `<section class="sec"><h2>내가 보낸 요청 <span>${MY_REQS.length}개</span></h2><div style="display:flex;flex-direction:column;gap:8px">${MY_REQS.map((r) => `<div class="card" style="padding:12px;display:flex;justify-content:space-between;gap:10px;align-items:center"><div style="min-width:0"><div style="font-weight:600;font-size:14px">${esc(r.brand ? r.brand + " " : "")}${esc(r.name)}</div><div class="brand">${esc(r.date)}${r.barcode ? " · " + esc(r.barcode) : ""} · 사진 ${r.photos}장</div></div><span class="pill review">${esc(r.status || "접수됨")}</span></div>`).join("")}</div></section>` : ""}
   ${ONLINE ? "" : '<p class="foot">체험 모드라 요청은 이 기기에만 저장돼요.</p>'}</div>`;
  const keep = () => { reqDraft.name = $("#rqn").value; reqDraft.brand = $("#rqb").value; reqDraft.barcode = $("#rqc").value; reqDraft.memo = $("#rqm").value; };
  $("#rqp").onchange = (e) => { keep(); reqDraft.files = [...e.target.files].slice(0, 5); $("#rqpn").textContent = `사진 ${reqDraft.files.length}장 선택됨`; };
  $("#rqsave").onclick = async () => {
    keep();
    if (!reqDraft.name.trim()) { $("#rqmsg").innerHTML = '<div class="alert">제품명을 입력해 주세요.</div>'; return; }
    if (!reqDraft.files.length) { $("#rqmsg").innerHTML = '<div class="alert">전성분 사진을 한 장 이상 골라주세요.</div>'; return; }
    $("#rqsave").disabled = true; $("#rqsave").textContent = "보내는 중...";
    if (ONLINE) {
      const paths = [];
      for (const [i, f] of reqDraft.files.entries()) {
        const dataUrl = await resizeImage(f, 1600, false), blob = await (await fetch(dataUrl)).blob();
        const path = `${user.id}/${Date.now()}_${i}.jpg`;
        const { error } = await sb.storage.from("request-photos").upload(path, blob, { contentType:"image/jpeg" });
        if (!error) paths.push(path);
      }
      const { error } = await sb.from("product_requests").insert({ name:reqDraft.name.trim(), brand:reqDraft.brand.trim() || null, barcode:reqDraft.barcode.replace(/\D/g, "") || null, memo:reqDraft.memo.trim() || null, photo_paths:paths });
      if (error) { $("#rqsave").disabled = false; $("#rqsave").textContent = "요청 보내기"; return toast("요청을 보내지 못했어요. 잠시 후 다시 시도해 주세요."); }
    } else {
      const reqs = ls.get("kb-requests", []); reqs.unshift({ name:reqDraft.name, brand:reqDraft.brand, barcode:reqDraft.barcode, photos:reqDraft.files.length, status:"접수됨", date:today() }); ls.set("kb-requests", reqs);
    }
    reqDraft = { name:"", brand:"", barcode:"", memo:"", files:[] };
    await request(); toast("요청을 받았어요. 등록되면 알려드릴게요.");
  };
}

// ---------- 화면: 등급 기준 ----------
function rules() {
  setTop("등급 기준", true);
  const blk = (t, v, arr) => `<div class="card rule" style="padding:14px"><h3><i class="dot" style="width:10px;height:10px;background:var(${v})"></i>${t}</h3><ul>${arr.map((x) => `<li>${x}</li>`).join("")}</ul></div>`;
  $("#view").innerHTML = `<div class="wrap">
   <div><h2 class="big" style="font-size:22px">강낭콩 성분 등급 기준</h2><div class="brand">버전 0.1 · 2026년 11월 3일</div></div>
   <section class="sec"><h2>기본 원칙</h2><ul class="plain">
    <li>등급은 성분 자체를 기준으로 매겨요. 함량은 공개되지 않아 반영하지 않아요. 전성분은 많이 들어간 순서로 적혀요.</li>
    <li>모든 등급에는 근거 자료를 남겨요. 근거가 없으면 등급 미정으로 둬요.</li>
    <li>지금 등급은 공개 자료로 매긴 1차 등급이에요. 수의사가 확인하면 '수의사 확인'으로 표시해요.</li>
    <li>판매, 광고, 제휴 여부는 등급에 영향을 주지 않아요.</li></ul></section>
   ${blk("높은 위험", "--risk-high", ["식약처 화장품 사용금지 원료 또는 EU 화장품 금지 성분", "반려견에게 소량으로도 독성이 명확히 보고된 성분 (예: 티트리 오일, 자일리톨)"])}
   ${blk("중간 위험", "--risk-mid", ["식약처·EU에서 사용 한도가 정해진 성분", "ASPCA 반려견 독성 식물 목록에 있는 식물(같은 속 포함)에서 얻은 추출물·오일", "구성 성분이 공개되지 않은 향료", "가축이나 다른 동물에서 독성이 보고된 식물"])}
   ${blk("낮은 위험", "--risk-low", ["위 기준에 해당하지 않고, 사람 화장품에 오래 널리 쓰여 온 일반 성분"])}
   ${blk("등급 미정", "--risk-none", ["판단할 공개 자료가 부족한 성분"])}
   <section class="sec"><h2>보조 규칙</h2><ul class="plain">
    <li>핥거나 피부에 남는 제품(발바닥 밤, 물티슈, 영양제)은 중간 위험 성분을 한 단계 높여 검토해요.</li>
    <li>브랜드나 사용자가 정정을 요청하면 근거를 확인해서 고치고, 고친 날짜와 이유를 남겨요.</li>
    <li>기준을 바꾸면 버전을 올리고 바뀐 내용을 공개해요.</li></ul></section>
   <section class="sec"><h2>맞춤 판정</h2><ul class="plain">
    <li>피하는 게 좋아요: 피하는 성분, 등록한 알레르기 묶음 성분, 높은 위험 성분이 하나라도 있을 때</li>
    <li>확인이 필요해요: 피부 고민과 관련해 주의할 점이 있거나, 중간 위험 성분이 3개 이상일 때</li>
    <li>잘 맞을 것 같아요: 위 두 경우에 해당하지 않을 때</li></ul></section>
  </div>`;
}

// ---------- 라우터 ----------
function route() {
  stopScanner();
  const h = location.hash.slice(1) || "home";
  let tab = "home";
  if (h.startsWith("p-")) { const id = h.slice(2); if (route._lastP !== id) { roleFilter = "전체"; showList = false; route._lastP = id; } product(id); }
  else if (h.startsWith("i-")) ingredient(h.slice(2));
  else if (h.startsWith("r-")) reviewForm(h.slice(2));
  else if (h === "compare") { tab = "shop"; compare(); }
  else if (h === "category") { tab = "category"; category(); }
  else if (h === "shop") { tab = "shop"; shop(); }
  else if (h === "profile") { tab = "profile"; profileView(); }
  else if (h === "rules") { tab = ""; rules(); }
  else if (h === "scan") { tab = ""; scan(); }
  else if (h === "request") { tab = "profile"; request(); }
  else home();
  document.querySelectorAll("#tabs a").forEach((a) => (a.dataset.tab === tab ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  scrollTo(0, 0);
}

// ---------- 시작 ----------
async function start() {
  $("#view").innerHTML = `<div class="empty">불러오는 중...</div>`;
  if (ONLINE) {
    try {
      const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.57.4/+esm");
      sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
      const { data } = await sb.auth.getSession(); user = data.session?.user || null;
      await loadOnline();
      if (user) await loadProfile();
      sb.auth.onAuthStateChange(async (_e, session) => {
        const was = user?.id; user = session?.user || null;
        if (user && user.id !== was) { await loadProfile(); toast("로그인했어요."); }
        if (was !== user?.id) { REVIEWS = {}; route(); }
      });
    } catch (e) {
      console.error(e);
      ONLINE = false;
      window.__kbError = String(e && (e.message || e.code || e)).slice(0, 200);
      toast("서버에 연결하지 못해 체험 모드로 보여드려요.");
      await loadSeed(); loadLocalReviews();
    }
  } else {
    await loadSeed(); loadLocalReviews();
  }
  try { IMGS = new Set(await (await fetch("data/images.json", { cache: "no-cache" })).json()); } catch (e) {}
  addEventListener("hashchange", route);
  route();
}
start();
if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
