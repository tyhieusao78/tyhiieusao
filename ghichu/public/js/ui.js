export const $ = (s, root = document) => root.querySelector(s);
export const $$ = (s, root = document) => [...root.querySelectorAll(s)];
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
/* Bỏ dấu để tìm "on tap" vẫn ra "Ôn tập" */
export const plain = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();

const svg = (d, cls = "") => `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const icons = {
  doc: svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/>'),
  back: svg('<path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/>'),
  out: svg('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>'),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>'),
  spark: svg('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 17v4M17 19h4"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  send: svg('<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4z"/>'),
  pin: svg('<path d="M9 4h6l-1 6 3 3v2H7v-2l3-3z"/><path d="M12 15v6"/>')
};

let timer;
export function toast(msg, isError = false) {
  const el = $("#toast");
  el.textContent = msg;
  el.className = "toast show" + (isError ? " error" : "");
  clearTimeout(timer);
  timer = setTimeout(() => (el.className = "toast"), 4000);
}

export function dialog(title, body, okText = "Đồng ý", { cancel = true, danger = false } = {}) {
  const d = $("#dialog");
  d.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2><p>${esc(body)}</p><div class="row end">
    ${cancel ? '<button class="btn ghost" value="no">Hủy</button>' : ""}
    <button class="btn ${danger ? "danger" : "primary"}" value="yes">${esc(okText)}</button></div></form>`;
  d.returnValue = "no";
  d.showModal();
  return new Promise(res => d.addEventListener("close", () => res(d.returnValue === "yes"), { once: true }));
}

export function errorText(e) {
  const map = {
    "auth/invalid-credential": "Email hoặc mật khẩu không đúng.",
    "auth/invalid-email": "Email không hợp lệ.",
    "auth/email-already-in-use": "Email này đã có tài khoản. Hãy đăng nhập.",
    "auth/weak-password": "Mật khẩu quá yếu.",
    "auth/too-many-requests": "Bạn thử quá nhiều lần. Đợi vài phút rồi thử lại.",
    "auth/network-request-failed": "Không kết nối được mạng.",
    "auth/operation-not-allowed": "Chưa bật đăng nhập Email/Password trong Firebase.",
    "auth/configuration-not-found": "Chưa bật Authentication trong Firebase.",
    "auth/api-key-not-valid.-please-pass-a-valid-api-key.": "apiKey trong config.js không đúng.",
    "permission-denied": "Bị từ chối quyền. Kiểm tra lại Rules của Firestore.",
    "not-found": "Chưa tạo Firestore Database trong Firebase.",
    "unavailable": "Không kết nối được máy chủ. Kiểm tra mạng.",
    "demo/no-email": "Chế độ chạy thử không gửi được email. Cần cấu hình Firebase.",
    "app/timeout": "Máy chủ chưa phản hồi. Kiểm tra mạng và đừng đóng trang, rồi bấm Lưu lại."
  };
  return map[e?.code] || "Có lỗi xảy ra: " + (e?.code || e?.message || "không rõ");
}
