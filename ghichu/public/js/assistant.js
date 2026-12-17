import { $, $$, esc, plain, icons, toast, errorText } from "./ui.js";
import { state, go, sortedNotes, withTimeout, CATEGORIES } from "./app.js";

let messages = null, mode = null, busy = false, session = 0;
const storeKey = () => `chat_${state.user.uid}`;
const persist = () => sessionStorage.setItem(storeKey(), JSON.stringify(messages.slice(-30)));
export function resetAssistant() { messages = null; mode = null; busy = false; session++; }

const QUICK = [["summary", "Tóm tắt ghi chú"], ["tag", "Gợi ý thẻ"], ["find", "Tìm ghi chú"], ["todo", "Việc cần làm"]];
const push = m => { messages.push(m); persist(); draw(); };
const say = (text, extra = {}) => push({ who: "ai", text, ...extra });
const clip = (s, n) => s.length > n ? s.slice(0, n) + "…" : s;
const asContext = notes => notes.map(n => `--- ${n.title} [${n.category}]\n${clip(n.content, 1500)}`).join("\n");

async function callAI(prompt, task, extra = {}) {
  if (!state.api.aiEnabled) {
    say("Trợ lý AI chưa được bật. Chủ website cần làm Giai đoạn 4 trong file HUONG-DAN.html. Hiện bạn vẫn dùng được \"Tìm ghi chú\".");
    return;
  }
  const mine = session;
  busy = true; draw();
  try {
    const text = (await withTimeout(state.api.askAI(prompt, task), 45000)).replace(/\*\*/g, "").trim();
    if (mine !== session) return;
    busy = false;
    if (extra.kind === "tag") {
      const cat = CATEGORIES.find(c => text.includes(c));
      say(text, { ...extra, category: cat, answer: true });
    } else say(text, { ...extra, answer: true });
  } catch (e) {
    if (mine !== session) return;
    busy = false;
    console.error(e);
    const t = String(e?.message || "");
    say(/429|quota/i.test(t) ? "Đã hết lượt AI miễn phí tạm thời. Hãy thử lại sau."
      : /app.?check|401|403/i.test(t) ? "AI bị từ chối. Kiểm tra cấu hình App Check (Giai đoạn 4)."
      : /404|not found/i.test(t) ? "Mô hình AI không còn dùng được. Đổi geminiModel trong js/config.js."
      : e.code === "app/timeout" ? "AI phản hồi quá lâu. Hãy thử lại."
      : "Không gọi được AI: " + errorText(e));
  }
}

function summarize(title, content) {
  push({ who: "me", text: `Tóm tắt ghi chú ${title}` });
  callAI(`Tóm tắt ghi chú sau và liệt kê việc cần làm (nếu có).\nTiêu đề: ${title}\n${clip(content, 12000)}`, { type: "summary", title, content }, { title: `Tóm tắt: ${title}` });
}
function suggest(n) {
  push({ who: "me", text: `Gợi ý thẻ cho ghi chú ${n.title}` });
  callAI(`Chọn đúng MỘT danh mục trong: ${CATEGORIES.join(", ")} cho ghi chú sau. Trả lời "Danh mục: <tên>" và một câu lý do.\n${n.title}\n${clip(n.content, 4000)}`,
    { type: "tag", title: n.title, content: n.content }, { kind: "tag", noteId: n.id, title: `Gợi ý thẻ: ${n.title}` });
}

function quick(type) {
  if (busy) return;
  mode = null;
  if (type === "find") {
    mode = "find";
    say("Bạn muốn tìm gì? Nhập từ khóa ở ô bên dưới.");
    $("#ask").focus();
  } else if (!state.loaded) say(state.loadError || "Đang tải ghi chú, bạn đợi một chút rồi bấm lại nhé.");
  else if (!state.notes.length) say("Bạn chưa có ghi chú nào.");
  else if (type === "todo") {
    push({ who: "me", text: "Việc cần làm của tôi là gì?" });
    callAI(`Từ các ghi chú sau, liệt kê việc cần làm, mỗi dòng một việc.\n${asContext(sortedNotes().slice(0, 30))}`, { type: "todo" }, { title: "Việc cần làm" });
  } else say(type === "summary" ? "Bạn muốn tóm tắt ghi chú nào?" : "Bạn muốn gợi ý thẻ cho ghi chú nào?",
    { pick: type });
}

function ask(text) {
  push({ who: "me", text });
  if (mode === "find") {
    mode = null;
    const words = plain(text).split(/\s+/).filter(Boolean);
    const found = sortedNotes().filter(n => words.every(w => plain(n.title + " " + n.content).includes(w)));
    say(found.length ? `Tìm thấy ${found.length} ghi chú:` : "Không có ghi chú nào chứa từ khóa đó.",
      { links: found.slice(0, 8).map(n => n.id) });
  } else callAI(`Câu hỏi: ${clip(text, 1000)}\n\nGhi chú của người dùng:\n${asContext(sortedNotes().slice(0, 30)) || "(chưa có)"}`, { type: "ask", question: text }, { title: clip(text, 60) });
}

function draw() {
  const log = $("#log");
  if (!log) return;
  const byId = id => state.notes.find(n => n.id === id);
  log.innerHTML = `<div class="msg ai"><span class="text">Chào bạn! Mình có thể giúp tóm tắt,\ngợi ý thẻ hoặc tìm ghi chú.\nBạn cần gì?</span></div>
    <div class="chips wrap">${QUICK.map(([k, t]) => `<button class="chip quick" data-q="${k}">${t}</button>`).join("")}</div>`
    + messages.map((m, i) => `<div class="msg ${m.who}"><span class="text">${esc(m.text)}</span>
      ${m.pick ? `<div class="chips wrap">${sortedNotes().slice(0, 12).map(n => `<button class="chip quick" data-pick="${m.pick}" data-id="${esc(n.id)}">${esc(n.title)}</button>`).join("")}</div>` : ""}
      ${(m.links || []).map(byId).filter(Boolean).map(n => `<a class="result" href="#/soan/${encodeURIComponent(n.id)}">${esc(n.title)}</a>`).join("")}
      ${m.answer ? `<div class="row wrap">
        ${m.category && byId(m.noteId) ? `<button class="btn primary small" data-apply="${i}">Áp dụng "${m.category}"</button>` : ""}
        <button class="btn primary small" data-save="${i}">Lưu thành ghi chú</button>
        <button class="btn ghost small" data-copy="${i}">Sao chép</button></div>` : ""}
    </div>`).join("")
    + (busy ? '<div class="msg ai muted">Đang suy nghĩ…</div>' : "");

  $$("[data-q]", log).forEach(b => b.onclick = () => quick(b.dataset.q));
  $$("[data-pick]", log).forEach(b => b.onclick = () => {
    const n = byId(b.dataset.id);
    if (busy || !n) return;
    b.dataset.pick === "summary" ? summarize(n.title, n.content) : suggest(n);
  });
  $$("[data-copy]", log).forEach(b => b.onclick = async () => {
    try { await navigator.clipboard.writeText(messages[b.dataset.copy].text); toast("Đã sao chép."); }
    catch { toast("Trình duyệt không cho sao chép. Hãy bôi đen rồi copy.", true); }
  });
  $$("[data-save]", log).forEach(b => b.onclick = async () => {
    const m = messages[b.dataset.save], now = Date.now();
    b.disabled = true;
    try {
      await withTimeout(state.api.saveNote(state.api.newId(), { title: clip(m.title || "Ghi chú từ AI", 110),
        content: clip(m.text, 19000), category: "Học tập", pinned: false, createdAt: now, updatedAt: now }));
      toast("Đã lưu thành ghi chú mới.");
    } catch (e) { toast(errorText(e), true); b.disabled = false; }
  });
  $$("[data-apply]", log).forEach(b => b.onclick = async () => {
    const m = messages[b.dataset.apply], n = byId(m.noteId);
    b.disabled = true;
    try {
      const { id, ...data } = n;
      await withTimeout(state.api.saveNote(id, { ...data, category: m.category, updatedAt: Date.now() }));
      toast("Đã đổi danh mục.");
    } catch (e) { toast(errorText(e), true); b.disabled = false; }
  });
  $("#send").disabled = busy;
  log.scrollTop = log.scrollHeight;
}

export function renderAssistant(view) {
  if (!messages) {
    try { messages = JSON.parse(sessionStorage.getItem(storeKey())) || []; } catch { messages = []; }
  }
  let request = null;
  try { request = JSON.parse(sessionStorage.getItem("ai_request")); } catch {}
  const back = request ? `/soan/${encodeURIComponent(request.from)}` : sessionStorage.getItem("ai_back") || "/ghi-chu";
  sessionStorage.setItem("ai_back", back);
  view.innerHTML = `<section class="page narrow chat">
    <header class="row"><button class="round" id="back" aria-label="Quay lại">${icons.back}</button>
      <div><h1>Trợ lý AI</h1><p class="muted">Hỏi nhanh về ghi chú của bạn</p></div></header>
    <div id="log" class="log" aria-live="polite"></div>
    <p class="hint center">${state.api.isDemo ? "Bản chạy trên máy chỉ lọc ghi chú, chưa dùng AI thật." : "AI có thể trả lời chưa chính xác, hãy kiểm tra lại."}</p>
    <form class="ask"><input id="ask" maxlength="1000" placeholder="Nhập câu hỏi..." aria-label="Câu hỏi" autocomplete="off">
      <button class="fab small" id="send" aria-label="Gửi">${icons.send}</button></form></section>`;
  $("#back").onclick = () => { sessionStorage.removeItem("ai_back"); go(back); };
  $("form", view).onsubmit = e => {
    e.preventDefault();
    const input = $("#ask"), text = input.value.trim();
    if (busy) return;
    if (!text) { toast("Hãy nhập câu hỏi.", true); return; }
    input.value = ""; ask(text);
  };
  draw();
  if (request && !busy) { sessionStorage.removeItem("ai_request"); summarize(request.title, request.content); }
}
