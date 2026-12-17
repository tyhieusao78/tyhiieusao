/* ============================================================
   FILE DUY NHẤT BẠN CẦN SỬA
   Để trống = "chế độ chạy thử" (dữ liệu chỉ lưu trên máy này).
   ============================================================ */

// BƯỚC FIREBASE: xóa cả khối dưới đây, dán khối firebaseConfig mà Firebase đưa cho bạn
const firebaseConfig = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};

// BƯỚC TRỢ LÝ AI: dán "site key" reCAPTCHA Enterprise vào giữa hai dấu nháy
const recaptchaSiteKey = "";

// Tên mô hình Gemini (đổi ở đây nếu Google ngừng mô hình này)
const geminiModel = "gemini-3.8-flash";

/* Các giá trị trên KHÔNG phải bí mật: dữ liệu được bảo vệ bằng đăng nhập,
   firestore.rules và App Check. TUYỆT ĐỐI không dán "Gemini API key" vào đây. */
