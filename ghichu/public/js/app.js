import { $, $$, esc, plain, icons, toast, dialog, errorText } from "./ui.js";
import { renderAssistant, resetAssistant } from "./assistant.js";

export const CATEGORIES = ["Học tập", "Công việc", "Cá nhân", "Ý tưởng"];
const view = $("#app");
export const state = { api: null, user: null, notes: [], loaded: false, loadError: "" };
let filter = "Tất cả", query = "", unsubscribe = null;

export const go = path => { if (location.hash === "#" + path) route(); else location.hash = path; };
const two = n => String(n).padStart(2, "0");
const millis = t => { const d = new Date(t); return `${two(d.getDate())}/${two(d.getMonth() + 1)}`; };
export const sortedNotes = () => [...state.notes].sort((a, b) => (b.pinned - a.pinned) || (b.updatedAt - a.updatedAt));
export const withTimeout = (p, ms = 12000) => Promise.race([p,
  new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error(), { code: "app/timeout" })), ms))]);

/* ---------- Đăng nhập / Đăng ký ---------- */
const field = (label, name, type, ph, auto, extra = "") => `
  <label class="field"><span>${label}</span>
  <input name="${name}" type="${type}" placeholder="${ph}" autocomplete="${auto}" required ${extra}></label>`;

function renderAuth(isRegister) {
  view.innerHTML = `<section class="auth ${isRegister ? "register" : "login"}">
    <div class="logo">${icons.doc}</div>
    <h1>${isRegister ? "Tạo tài khoản" : "Chào mừng trở lại"}</h1>
    <p class="muted">${isRegister ? "Chỉ mất một phút để bắt đầu." : "Đăng nhập để xem và quản lý ghi chú<br>cá nhân của bạn."}</p>
    <form novalidate>
      ${isRegister ? field("Họ và tên", "name", "text", "Nguyễn Văn A", "name", 'maxlength="60"') : ""}
      ${field("Email", "email", "email", "ten@email.com", "email")}
      ${field("Mật khẩu", "password", "password", isRegister ? "Tạo mật khẩu" : "Nhập mật khẩu", isRegister ? "new-password" : "current-password")}
      ${isRegister ? `<p class="hint">Ít nhất 8 ký tự.</p>
        ${field("Nhập lại mật khẩu", "confirm", "password", "Nhập lại mật khẩu", "new-password")}
        <div class="row"><label class="check"><input type="checkbox" name="terms"> Tôi đồng ý với</label>
          <button type="button" class="link" id="terms">điều khoản sử dụng</button></div>`
      : `<div class="row between"><label class="check"><input type="checkbox" name="remember"> Ghi nhớ đăng nhập</label>
          <button type="button" class="link" id="forgot">Quên mật khẩu?</button></div>`}
      <p class="form-error" role="alert"></p>
      <button class="btn primary block">${isRegister ? "Đăng ký" : "Đăng nhập"}</button>
    </form>
    <p class="switch">${isRegister ? 'Đã có tài khoản? <a href="#/dang-nhap">Đăng nhập</a>' : 'Chưa có tài khoản? <a href="#/dang-ky">Đăng ký</a>'}</p>
  </section>`;

  const form = $("form", view), err = $(".form-error", view);
  $("#terms", view)?.addEventListener("click", () => dialog("Điều khoản sử dụng",
    state.api.isDemo ? "Đây là website học tập chạy trên máy của bạn. Tài khoản và ghi chú chỉ lưu trong trình duyệt này; xóa dữ liệu trình duyệt sẽ mất hết. Không lưu thông tin nhạy cảm trong ghi chú." : "Đây là website học tập. Ghi chú của bạn được lưu trên Google Firebase và chỉ tài khoản của bạn đọc được qua website (chủ dự án vẫn có quyền quản trị dữ liệu). Khi dùng Trợ lý AI, nội dung ghi chú được gửi tới Google Gemini; ở gói miễn phí Google có thể dùng nội dung đó để cải thiện sản phẩm. Không lưu mật khẩu hay thông tin nhạy cảm trong ghi chú.",
    "Đã hiểu", { cancel: false }));
  $("#forgot", view)?.addEventListener("click", async () => {
    const email = form.email.value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) { err.textContent = "Nhập email vào ô Email trước, rồi bấm Quên mật khẩu."; return; }
    try {
      await state.api.resetPassword(email);
      err.textContent = "";
      toast("Nếu email đã đăng ký, bạn sẽ nhận được thư đặt lại mật khẩu (xem cả mục Spam).");
    } catch (e) { err.textContent = errorText(e); }
  });
  form.addEventListener("submit", async ev => {
    ev.preventDefault();
    const v = Object.fromEntries(new FormData(form));
    const email = (v.email || "").trim();
    let problem = "";
    if (isRegister && !v.name.trim()) problem = "Hãy nhập họ và tên.";
    else if (!/^\S+@\S+\.\S+$/.test(email)) problem = "Email không hợp lệ.";
    else if (!v.password) problem = "Hãy nhập mật khẩu.";
    else if (isRegister && v.password.length < 8) problem = "Mật khẩu cần ít nhất 8 ký tự.";
    else if (isRegister && v.password !== v.confirm) problem = "Hai mật khẩu không giống nhau.";
    else if (isRegister && !v.terms) problem = "Bạn cần đồng ý với điều khoản sử dụng.";
    err.textContent = problem;
    if (problem) return;
    const btn = $("button.primary", form);
    btn.disabled = true;
    try {
      if (isRegister) {
        await state.api.register(v.name.trim(), email, v.password);
        toast("Đã tạo tài khoản.");
      } else await state.api.login(email, v.password, Boolean(v.remember));
    } catch (e) { err.textContent = errorText(e); btn.disabled = false; }
  });
}

/* ---------- Danh sách ghi chú ---------- */
function renderList() {
  view.innerHTML = `<section class="page list">
    <header class="row between"><h1>Ghi chú của tôi</h1>
      <button class="link with-icon" id="logout">${icons.out} Đăng xuất</button></header>
    <label class="search">${icons.search}<input type="search" id="q" placeholder="Tìm ghi chú..." aria-label="Tìm ghi chú" value="${esc(query)}"></label>
    <div class="chips" role="group" aria-label="Lọc theo danh mục">${["Tất cả", ...CATEGORIES.slice(0, 3)].map(c =>
      `<button class="chip ${c === filter ? "on" : ""}" aria-pressed="${c === filter}" data-c="${c}">${c}</button>`).join("")}</div>
    <div id="cards" class="cards"></div>
    <div class="bottom-bar">
      <a class="btn open-ai" href="#/tro-ly">${icons.spark} Trợ lý AI</a>
      <a class="fab" href="#/soan/moi" aria-label="Thêm ghi chú">${icons.plus}</a>
    </div></section>`;
  $("#logout").onclick = async () => {
    if (!await dialog("Đăng xuất?", "Bạn sẽ cần đăng nhập lại để xem ghi chú.", "Đăng xuất")) return;
    try { await state.api.logout(); } catch (e) { toast(errorText(e), true); }
  };
  $("#q").oninput = e => { query = e.target.value; renderCards(); };
  $$(".chip").forEach(b => b.onclick = () => { filter = b.dataset.c; renderList(); });
  renderCards();
}

function renderCards() {
  const box = $("#cards");
  if (!box) return;
  if (state.loadError) { box.innerHTML = `<p class="empty error">${esc(state.loadError)}</p>`; return; }
  if (!state.loaded) { box.innerHTML = '<p class="empty">Đang tải ghi chú…</p>'; return; }
  const q = plain(query.trim());
  const list = sortedNotes().filter(n => (filter === "Tất cả" || n.category === filter)
    && (!q || plain(n.title + " " + n.content).includes(q)));
  box.innerHTML = list.length ? list.map(n => `
    <a class="card" href="#/soan/${encodeURIComponent(n.id)}">
      <h2>${n.pinned ? `<span title="Đã ghim">${icons.pin}</span>` : ""}${esc(n.title)}</h2>
      <p>${esc(n.preview || n.content.slice(0, 200))}</p>
      <div class="row between"><span class="tag">${esc(n.category)}</span><time>${millis(n.updatedAt)}</time></div>
    </a>`).join("")
    : `<p class="empty">${state.notes.length ? "Không tìm thấy ghi chú phù hợp." : "Chưa có ghi chú nào. Bấm nút + để tạo ghi chú đầu tiên."}</p>`;
}

/* ---------- Soạn ghi chú ---------- */
const draftKey = id => `draft_${state.user.uid}_${id}`;
function renderEditor(id) {
  const isNew = id === "moi";
  if (!isNew && !state.loaded) { view.innerHTML = `<p class="loading">${esc(state.loadError || "Đang tải ghi chú…")}</p>`; return; }
  const note = isNew ? null : state.notes.find(n => n.id === id);
  if (!isNew && !note) { toast("Ghi chú không còn tồn tại.", true); go("/ghi-chu"); return; }
  const base = note ? { title: note.title, content: note.content, category: note.category, pinned: note.pinned }
    : { title: "", content: "", category: CATEGORIES.includes(filter) ? filter : "Học tập", pinned: false };
  let draft = null;
  try { draft = JSON.parse(sessionStorage.getItem(draftKey(id))); } catch {}
  const data = { ...base, ...draft };
  const newNoteId = isNew ? state.api.newId() : id;

  view.innerHTML = `<section class="page narrow editor">
    <header class="row"><button class="round" id="back" aria-label="Quay lại">${icons.back}</button><h1>Soạn ghi chú</h1></header>
    ${draft ? '<p class="notice">Đã khôi phục bản nháp chưa lưu. <button class="link" id="discard">Bỏ bản nháp</button></p>' : ""}
    <label class="field"><span>Tiêu đề</span><input id="title" maxlength="120" placeholder="Nhập tiêu đề" value="${esc(data.title)}"></label>
    <fieldset><legend>Danh mục</legend><div class="chips">${CATEGORIES.map(c =>
      `<label class="chip radio"><input type="radio" name="cat" value="${c}" ${c === data.category ? "checked" : ""}><span>${c}</span></label>`).join("")}</div></fieldset>
    <label class="field grow"><span>Nội dung</span><textarea id="content" maxlength="20000" placeholder="Viết ghi chú của bạn...">${esc(data.content)}</textarea></label>
    <label class="check"><input type="checkbox" id="pinned" ${data.pinned ? "checked" : ""}> Ghim ghi chú lên đầu danh sách</label>
    <button class="btn outline block" id="summarize">${icons.spark} Tóm tắt bằng AI</button>
    <div class="actions"><button class="btn danger-outline" id="delete">${isNew ? "Hủy" : "Xóa"}</button>
      <button class="btn primary" id="save">Lưu ghi chú</button></div></section>`;

  const read = () => ({ title: $("#title").value, content: $("#content").value,
    category: $("input[name=cat]:checked").value, pinned: $("#pinned").checked });
  const dirty = () => JSON.stringify(read()) !== JSON.stringify(base);
  const clearDraft = () => sessionStorage.removeItem(draftKey(id));
  const keep = () => dirty() ? sessionStorage.setItem(draftKey(id), JSON.stringify(read())) : clearDraft();
  $(".editor").addEventListener("input", keep);

  $("#discard")?.addEventListener("click", () => { clearDraft(); renderEditor(id); });
  $("#back").onclick = async () => {
    if (dirty() && !await dialog("Bỏ thay đổi?", "Ghi chú chưa được lưu.", "Bỏ thay đổi", { danger: true })) return;
    clearDraft(); go("/ghi-chu");
  };
  $("#save").onclick = async () => {
    const d = read();
    d.title = d.title.trim();
    if (!d.title && !d.content.trim()) { toast("Hãy nhập tiêu đề hoặc nội dung.", true); return; }
    if (!d.title) d.title = d.content.trim().split("\n")[0].slice(0, 60);
    const btn = $("#save");
    btn.disabled = true; btn.textContent = "Đang lưu…";
    const now = Date.now();
    try {
      await withTimeout(state.api.saveNote(newNoteId, { ...d, createdAt: note?.createdAt ?? now, updatedAt: now }));
      clearDraft(); toast("Đã lưu ghi chú."); go("/ghi-chu");
    } catch (e) { toast(errorText(e), true); btn.disabled = false; btn.textContent = "Lưu ghi chú"; }
  };
  $("#delete").onclick = async () => {
    if (isNew) { $("#back").click(); return; }
    if (!await dialog("Xóa ghi chú?", `"${note.title}" sẽ bị xóa vĩnh viễn.`, "Xóa", { danger: true })) return;
    try {
      await withTimeout(state.api.deleteNote(id));
      clearDraft(); toast("Đã xóa ghi chú."); go("/ghi-chu");
    } catch (e) { toast(errorText(e), true); }
  };
  $("#summarize").onclick = () => {
    const d = read();
    if (!d.content.trim()) { toast("Hãy viết nội dung trước khi tóm tắt.", true); return; }
    keep();
    sessionStorage.setItem("ai_request", JSON.stringify({ type: "summary", title: d.title || "Ghi chú chưa đặt tên", content: d.content, from: id }));
    go("/tro-ly");
  };
}

/* ---------- Điều hướng ---------- */
function route() {
  if (!state.api) return;
  if ($("#dialog").open) $("#dialog").close();
  const [, page = "", arg] = location.hash.split("/");
  if (!state.user) {
    if (page !== "dang-ky" && page !== "dang-nhap") { location.replace("#/dang-nhap"); return; }
    renderAuth(page === "dang-ky");
  } else if (page === "soan" && arg) renderEditor(decodeURIComponent(arg));
  else if (page === "tro-ly") renderAssistant(view);
  else if (page === "ghi-chu") renderList();
  else location.replace("#/ghi-chu");
}

function onNotes(notes) {
  const first = !state.loaded;
  state.notes = notes; state.loaded = true; state.loadError = "";
  const page = location.hash.split("/")[1];
  if (page === "ghi-chu") renderCards();
  else if (first && (page === "soan" || page === "tro-ly")) route();
}

async function init() {
  const configured = typeof firebaseConfig !== "undefined" && firebaseConfig.apiKey && firebaseConfig.projectId;
  try {
    state.api = await import(configured ? "./backend-firebase.js" : "./backend-demo.js");
  } catch (e) {
    console.error(e);
    view.innerHTML = '<p class="loading">Không tải được website. Kiểm tra mạng, rồi kiểm tra file js/config.js và tải lại trang.</p>';
    return;
  }
  addEventListener("hashchange", route);
  state.api.onUser(user => {
    if (user && user.uid === state.user?.uid) {
      state.user = user;
      if (location.hash === "#/ghi-chu") renderList();
      return;
    }
    unsubscribe?.(); unsubscribe = null;
    if (!user && state.user) {
      // Đăng xuất: xóa dấu vết của người dùng cũ trên tab này
      sessionStorage.clear(); resetAssistant(); filter = "Tất cả"; query = "";
    }
    Object.assign(state, { user, notes: [], loaded: false, loadError: "" });
    if (user) {
      if (/^#\/dang-/.test(location.hash)) history.replaceState(null, "", "#/ghi-chu");
      unsubscribe = state.api.subscribeNotes(onNotes, e => { state.loadError = errorText(e); route(); });
    }
    route();
  });
}
init();
