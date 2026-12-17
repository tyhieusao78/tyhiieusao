/* CHẾ ĐỘ CHẠY THỬ: chưa điền Firebase. Mọi thứ lưu trong trình duyệt của máy này. */
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const fail = code => { throw Object.assign(new Error(code), { code }); };
const hash = async s => {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
};
let userCb, notesCb;
/* 14 ghi chú mẫu (4 ghi chú ban đầu + 10 ghi chú bổ sung; xóa được như ghi chú thường) */
const samples = () => [
  ["Ôn tập CNTT 4.0 – Bài 3", "Học tập", 12, "Xu hướng CNTT: AI tạo sinh, điện toán đám mây, IoT.\nCần xem lại: ví dụ thực tế cho từng xu hướng.\nHỏi thầy: cách xây thư viện số trong NotebookLM.", "Tóm tắt xu hướng AI, điện toán đám mây\nvà IoT trước buổi kiểm tra."],
  ["Việc cần làm tuần này", "Công việc", 12, "Nộp assignment phần 2, xác nhận lịch bảo vệ với giảng viên.", "Nộp assignment phần 2, xác nhận lịch\nbảo vệ với giảng viên."],
  ["Ý tưởng cho ứng dụng", "Cá nhân", 11, "Thêm nhắc nhở theo giờ và gắn thẻ màu cho từng ghi chú.", "Thêm nhắc nhở theo giờ và gắn thẻ\nmàu cho từng ghi chú."],
  ["Danh sách cần mua", "Cá nhân", 10, "Vở, bút highlight, sạc dự phòng cho buổi học nhóm.", "Vở, bút highlight, sạc dự phòng cho\nbuổi học nhóm."],
  ["Kế hoạch học Python", "Học tập", 9, "Ôn biến, kiểu dữ liệu, câu lệnh điều kiện và vòng lặp. Mỗi ngày làm ít nhất 2 bài tập nhỏ. Cuối tuần làm một chương trình quản lý danh sách việc cần làm.", "Ôn Python mỗi ngày và hoàn thành một dự án nhỏ cuối tuần."],
  ["Mục tiêu tháng này", "Cá nhân", 8, "Hoàn thành bài tập đúng hạn, luyện tiếng Anh 15 phút mỗi ngày, đọc thêm tài liệu về lập trình AI và sắp xếp góc học tập gọn gàng.", "Học đều đặn, luyện tiếng Anh và hoàn thành bài tập đúng hạn."],
  ["Ý tưởng website học tập", "Ý tưởng", 7, "Tạo website lưu tài liệu theo từng môn học. Có chức năng tìm kiếm, đánh dấu tài liệu quan trọng và ghi chú nhanh sau mỗi buổi học.", "Website lưu tài liệu, tìm kiếm và ghi chú theo môn học."],
  ["Lịch học trong tuần", "Học tập", 6, "Thứ hai: Python. Thứ ba: tiếng Anh. Thứ tư: HTML và CSS. Thứ năm: JavaScript. Thứ sáu: ôn tập và sửa bài tập còn thiếu.", "Lịch ôn Python, tiếng Anh, HTML, CSS và JavaScript."],
  ["Việc cần hoàn thành hôm nay", "Công việc", 5, "Kiểm tra thông báo lớp, hoàn thành bài thực hành, gửi bài lên hệ thống và chuẩn bị câu hỏi cho buổi học tiếp theo.", "Kiểm tra thông báo, làm bài thực hành và chuẩn bị câu hỏi."],
  ["Ghi nhớ lệnh Git", "Học tập", 4, "git status: xem trạng thái tệp. git add .: đưa thay đổi vào vùng chuẩn bị. git commit -m: lưu một mốc thay đổi. git push: tải thay đổi lên kho trực tuyến.", "Nhớ các lệnh Git cơ bản: status, add, commit và push."],
  ["Dự định tiết kiệm", "Cá nhân", 3, "Ghi lại các khoản chi trong tuần, phân biệt khoản cần thiết và khoản có thể trì hoãn. Ưu tiên tiết kiệm trước khi mua đồ chưa thật sự cần.", "Theo dõi chi tiêu và ưu tiên những khoản thật sự cần thiết."],
  ["Ý tưởng ứng dụng nhắc việc", "Ý tưởng", 2, "Ứng dụng cho phép tạo công việc, chọn ngày nhắc, đặt mức ưu tiên và đánh dấu hoàn thành. Giao diện cần dễ nhìn trên cả điện thoại và máy tính.", "Ứng dụng nhắc việc có ngày nhắc và mức ưu tiên."],
  ["Tổng kết cuối tuần", "Cá nhân", 1, "Việc đã làm tốt: hoàn thành một số bài tập và học thêm kiến thức mới. Cần cải thiện: hạn chế trì hoãn, chia việc lớn thành các bước nhỏ và nghỉ ngơi hợp lý.", "Tổng kết việc đã làm và điều cần cải thiện tuần tới."],
  ["Tài liệu cần đọc về AI", "Học tập", 1, "Tìm hiểu khái niệm học máy, mạng nơ-ron, dữ liệu huấn luyện và cách đánh giá kết quả mô hình. Ghi lại ví dụ dễ hiểu cho từng khái niệm.", "Tìm hiểu học máy, mạng nơ-ron và dữ liệu huấn luyện."]
].map(([title, category, day, content, preview], i) => {
  const t = new Date(2026, 11, day, 12, 0, 10 - i).getTime();
  return { id: "mau" + i, title, category, content, preview, pinned: false, createdAt: t, updatedAt: t };
});
const session = () => sessionStorage.getItem("demo_uid") || localStorage.getItem("demo_uid");
const current = () => {
  const u = read("demo_users", []).find(x => x.uid === session());
  return u ? { uid: u.uid, email: u.email, name: u.name } : null;
};
function start(uid, remember) {
  sessionStorage.removeItem("demo_uid"); localStorage.removeItem("demo_uid");
  (remember ? localStorage : sessionStorage).setItem("demo_uid", uid);
  userCb(current());
}

export const isDemo = true;
export const aiEnabled = true;
export function onUser(cb) { userCb = cb; cb(current()); }
export async function register(name, email, password) {
  const users = read("demo_users", []);
  email = email.toLowerCase();
  if (users.some(u => u.email === email)) fail("auth/email-already-in-use");
  const uid = crypto.randomUUID();
  users.push({ uid, name, email, pass: await hash(uid + password) });
  write("demo_users", users);
  write("demo_notes_" + uid, samples());
  start(uid, true);
}
export async function login(email, password, remember) {
  const u = read("demo_users", []).find(x => x.email === email.toLowerCase());
  if (!u || u.pass !== await hash(u.uid + password)) fail("auth/invalid-credential");
  start(u.uid, remember);
}
export async function logout() {
  sessionStorage.removeItem("demo_uid"); localStorage.removeItem("demo_uid");
  userCb(null);
}
export async function resetPassword() { fail("demo/no-email"); }

const key = () => "demo_notes_" + session();
export function subscribeNotes(onData) {
  notesCb = onData; onData(read(key(), []));
  return () => { notesCb = null; };
}
export const newId = () => crypto.randomUUID();
export async function saveNote(id, data) {
  const list = read(key(), []).filter(n => n.id !== id);
  list.push({ id, ...data });
  write(key(), list); notesCb?.(list);
}
export async function deleteNote(id) {
  const list = read(key(), []).filter(n => n.id !== id);
  write(key(), list); notesCb?.(list);
}
/* Bản chạy trên máy không gọi AI thật: chỉ lọc và trích câu từ ghi chú */
const TODO = /(cần|hỏi|nộp|xác nhận|mua|làm|thêm)/i;
const parts = text => text.split(/\n|(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean);
export async function askAI(prompt, task) {
  const notes = read(key(), []);
  if (task.type === "summary") {
    const all = parts(task.content), todo = all.filter(s => /^(cần|hỏi|nộp)/i.test(s));
    const main = all.filter(s => !todo.includes(s)).slice(0, 2);
    return "Tóm tắt: " + (main.join(" ") || all[0]) + (todo.length ? "\nCần làm: " + todo.join(" ") : "");
  }
  if (task.type === "tag") {
    const t = (task.title + " " + task.content).toLowerCase();
    const cat = /(ôn|học|bài|thi|môn)/.test(t) ? "Học tập" : /(ý tưởng|sáng kiến)/.test(t) ? "Ý tưởng"
      : /(việc|nộp|họp|dự án|deadline)/.test(t) ? "Công việc" : "Cá nhân";
    return "Danh mục: " + cat + "\nGợi ý dựa trên từ khóa trong ghi chú.";
  }
  if (task.type === "todo") {
    const lines = notes.flatMap(n => parts(n.content).filter(s => TODO.test(s)));
    return lines.length ? lines.slice(0, 10).map(s => "• " + s).join("\n") : "Không thấy việc cần làm trong ghi chú.";
  }
  const words = task.question.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 2);
  const scored = notes.map(n => [words.filter(w => (n.title + " " + n.content).toLowerCase().includes(w)).length, n])
    .filter(x => x[0]).sort((a, b) => b[0] - a[0]);
  return scored.length ? "Ghi chú liên quan nhất: " + scored[0][1].title + "\n" + scored[0][1].content
    : "Mình không tìm thấy thông tin này trong ghi chú của bạn.";
}
