# 👷 Nghiệm thu công việc

Web app quản lý **hồ sơ nghiệm thu công việc xây dựng**, chạy trên **Google Apps Script** và lưu dữ liệu trong **Google Sheet**.

Mỗi đợt nghiệm thu đi qua 3 bước:

> **Nhập kết quả kiểm tra** → **Máy tự soát lỗi** (có thể nhờ thêm AI soát lại) → **Xuất PDF** 3 biên bản, tải thẳng về máy (kèm bản sao trên Google Drive nếu có quyền)

Bài tập nhóm 9, môn *Ứng dụng AI trong quản lý xây dựng*.

---

## ✨ Tính năng chính

| Chức năng | Mô tả |
|---|---|
| Tự đánh số đợt | Mã đợt tăng dần: `NT0001`, `NT0002`… (tiền tố đặt trong sheet `CAU_HINH`) |
| Kiểm tra quy tắc | Báo **lỗi** và **cảnh báo** trước khi lưu (xem mục [Quy tắc kiểm tra](#-quy-tắc-kiểm-tra)) |
| Xuất PDF | 1 file gồm 3 biên bản: Phiếu yêu cầu nghiệm thu (mẫu 010), Biên bản kiểm tra (mẫu 016/017/018), Biên bản nghiệm thu công việc (mẫu 011). Tự tải về máy, có nút Tải lại và Xem & in; không cần quyền Drive |
| Tích tất cả đạt | 1 ô tích đánh Đạt cho mọi tiêu chí; kết luận Đạt / Không đạt tự hiện theo kết quả từng mục |
| Ngày dd/mm/yyyy | Ô ngày hiện và gõ dạng 15/12/2026 (Sheet vẫn lưu 2026-12-15) |
| AI soát lỗi | Claude đọc lại đợt nghiệm thu, chỉ ra chỗ quy tắc máy không bắt được |
| Nhật ký | Ghi lại mọi lần tạo, sửa, huỷ, in: ai làm, lúc nào, đổi gì |
| Theo vị trí | Bảng vị trí × loại công việc, thấy ngay chỗ nào đã/chưa nghiệm thu |
| Lịch | Xem các đợt theo tháng, bấm ngày để tạo đợt mới |

## 🖥️ 7 màn hình

| Nút | Màn hình | Dùng để |
|---|---|---|
| 🏠 | Tổng quan | Số đợt theo trạng thái, đợt sắp tới, đợt quá hạn chưa in |
| 📋 | Danh sách đợt | Lọc, tìm kiếm, mở đợt |
| 📍 | Theo vị trí | Ma trận vị trí × loại công việc theo thứ tự thi công |
| 📅 | Lịch | Lịch nghiệm thu theo tháng |
| ✏️ | Nhập đợt | Nhập/sửa đợt, đánh dấu Đạt/Không đạt từng mục (hoặc tích Tất cả đạt), kết luận tự động, lưu, AI soát lỗi, xuất PDF |
| 📚 | Danh mục | Nhân sự, hạng mục, loại công việc, mục kiểm tra |
| 🕘 | Nhật ký | 300 thay đổi mới nhất |

<!-- Gợi ý: chụp màn hình web app, tải ảnh vào thư mục "anh" của kho rồi bỏ dấu chú thích dòng dưới -->
<!-- ![Màn hình Tổng quan](anh/tong-quan.png) -->

---

## 📁 Cấu trúc mã

| File | Phần | Việc |
|---|---|---|
| `M0-Config.gs` | M0 – Nền | Tên 7 bảng (`SHEET`), đọc bảng theo tên cột (`docBang`), đọc cấu hình (`docCauHinh`) |
| `M0-Api.gs` | M0 – Nền | Cổng chung `api(hanhDong, thamSo)`: giao diện chỉ gọi duy nhất hàm này, trả `{ok, data}` hoặc `{ok:false, loi}` |
| `M0-KhoiTao.gs` | M0 – Nền | Tạo/kiểm tra 7 bảng, định dạng cột, menu **Hồ sơ KCS** trong Google Sheet |
| `M1-NghiemThu.gs` | M1 – Dữ liệu | Lưu đợt, đánh số, kiểm tra quy tắc, nhật ký, danh mục, thống kê, nạp dữ liệu mẫu |
| `M2-InPdf.gs` | M2 – In ấn | Đổ dữ liệu vào 3 mẫu biên bản dạng HTML → đổi sang PDF → gửi về web app để tải về máy, lưu bản sao Drive nếu có quyền |
| `M3-AI.gs` | M3 – AI | Gọi Claude soát lỗi, trả kết quả theo khuôn JSON cố định |
| `Index.html` | Giao diện | 7 màn hình, gọi máy chủ qua `google.script.run.api(...)` |
| `HUONG_DAN_CAI_DAT.md` | Tài liệu | Hướng dẫn cài đặt từng bước |

### Luồng gọi

```mermaid
flowchart LR
  UI["Index.html<br/>(giao diện)"] -->|"google.script.run.api()"| API["M0-Api.gs<br/>api()"]
  API --> M1["M1-NghiemThu.gs"]
  API --> M2["M2-InPdf.gs"]
  API --> M3["M3-AI.gs"]
  M1 --> CFG["M0-Config.gs<br/>docBang / docCauHinh"]
  M2 --> CFG
  CFG --> SHEET[("Google Sheet<br/>7 bảng")]
  M2 --> MAY["Tải PDF về máy"]
  M2 -.->|nếu có quyền| DRIVE[("Google Drive<br/>thư mục PDF")]
  M3 --> CLAUDE(["Claude API"])
```

### Các hành động gọi qua `api()`

`ping`, `docBang`, `docCauHinh`, `layDanhMuc`, `layDanhSachDot`, `layDot`, `kiemTraDot`, `luuDot`, `huyDot`, `luuDanhMuc`, `thongKe`, `layNhatKy`, `taoPdf`, `aiSoatLoi`

Hành động không có trong danh sách bị từ chối (ví dụ `api('xoaHet')` → `ok:false`).

---

## 🗂️ Cấu trúc 7 bảng trong Google Sheet

Dòng 1 của mỗi sheet là tên cột. **Không tự đổi tên cột.** Muốn thêm cột: thêm vào cuối danh sách trong `M0-KhoiTao.gs` rồi chạy lại khởi tạo.

| Sheet | Các cột |
|---|---|
| `CAU_HINH` | KHOA, GIA_TRI, GHI_CHU |
| `NHAN_SU` | MA_NS, HO_TEN, CHUC_VU, DON_VI, EMAIL, SO_DIEN_THOAI, VAI_TRO, TRANG_THAI |
| `HANG_MUC` | MA_HM, TEN_HM, VI_TRI, GHI_CHU, TRANG_THAI |
| `LOAI_CONG_VIEC` | MA_LCV, TEN_LCV, TIEU_CHUAN, THU_TU, TRANG_THAI |
| `DOT_NGHIEM_THU` | MA_DOT, MA_HM, MA_LCV, VI_TRI, NGAY_KCS, NGUOI_KCS, NGAY_NGHIEM_THU, DAI_DIEN_TVGS, KET_QUA_KIEM_TRA, KET_LUAN, TRANG_THAI, GHI_CHU, NGUOI_TAO, NGAY_TAO, GIO_BAT_DAU, GIO_KET_THUC, LINK_PDF |
| `MUC_KIEM_TRA` | MA_MKT, MA_LCV, THU_TU, NOI_DUNG, YEU_CAU, PHUONG_PHAP, TRANG_THAI |
| `NHAT_KY` | THOI_GIAN, NGUOI_DUNG, HANH_DONG, BANG, MA_BAN_GHI, NOI_DUNG |

**Quy ước:** trong Sheet, ngày ghi `năm-tháng-ngày` (ví dụ `2026-12-15`); trên web app ngày hiện và gõ dạng `15/12/2026`, giờ ghi `08h30`.

**Trạng thái đợt:** Nháp → Có lỗi / Đã kiểm tra → Đã xuất PDF (hoặc Đã huỷ). Sửa đợt đã in thì trạng thái quay về *Đã kiểm tra* và nhật ký ghi "CẦN IN LẠI PDF".

---

## ✅ Quy tắc kiểm tra

**Lỗi (chặn in PDF):**
- Thiếu thông tin bắt buộc; ngày sai định dạng
- Ngày KCS sau ngày nghiệm thu
- Giờ sai dạng `08h30`; giờ kết thúc trước giờ bắt đầu
- Đại diện TVGS không có vai trò TVGS; người KCS trùng người TVGS
- Chưa có Chỉ huy trưởng trong danh mục nhân sự
- Còn mục kiểm tra chưa đánh giá
- Có mục *Không đạt* nhưng kết luận lại là *Đạt*

**Cảnh báo (vẫn lưu được):**
- Nghiệm thu vào Chủ nhật
- Người KCS không có vai trò KCS
- Làm sai thứ tự công việc (ví dụ đổ bê tông khi chưa nghiệm thu ván khuôn, cốt thép ở cùng vị trí)
- Trùng đợt đã nghiệm thu đạt
- Mục *Không đạt* chưa ghi yêu cầu sửa chữa

---

## 🚀 Cài đặt nhanh

Chi tiết từng bước: xem **[HUONG_DAN_CAI_DAT.md](HUONG_DAN_CAI_DAT.md)**.

1. Tạo Google Sheet, mở **Tiện ích mở rộng → Apps Script**.
2. Tạo đủ các file như bảng [Cấu trúc mã](#-cấu-trúc-mã), dán nội dung tương ứng, bấm **Lưu**.
3. Tải lại Sheet, chạy menu **Hồ sơ KCS → Khởi tạo / kiểm tra 7 bảng**, rồi **Hồ sơ KCS → Nạp danh mục mẫu + cấu hình in**.
4. Điền cột `GIA_TRI` trong sheet `CAU_HINH` (tên dự án, nhà thầu, CĐT, TVGS, địa điểm…).
5. **Triển khai → Tùy chọn triển khai mới → Ứng dụng web**, rồi mở đường link `/exec`.
6. *(Không bắt buộc)* Bật AI: **Cài đặt dự án → Thuộc tính tập lệnh**, thêm `ANTHROPIC_API_KEY`.

Sau mỗi lần sửa mã: **Triển khai → Quản lý các lần triển khai → ✏️ → Phiên bản mới → Triển khai** (link giữ nguyên).

---

## 🔒 Bảo mật

- **Không** đưa khoá AI vào mã hay lên GitHub. Khoá chỉ đặt trong *Thuộc tính tập lệnh* của Apps Script.
- Khi gọi AI, chỉ gửi nội dung đợt nghiệm thu; **không** gửi email, số điện thoại.
- Dữ liệu nhân sự, hạng mục trong bản mẫu là **tên giả** để chạy thử. Không đưa thông tin thật của công trình hay người thật lên kho công khai.
- Ô nhập bắt đầu bằng `=`, `+`, `-`, `@` được tự thêm dấu `'` để Sheet không hiểu nhầm là công thức.

---

## 👥 Phân công nhóm

| Vai trò | Phụ trách |
|---|---|
| Trưởng nhóm | M0 – cổng chung `api()`, cấu trúc 7 bảng |
| Bạn 1 | M1 – dữ liệu, đánh số, quy tắc kiểm tra |
| Bạn 2 | Giao diện `Index.html` |
| Bạn 3 | M2 – xuất PDF |
| Bạn 4 | Mẫu biên bản 010, 011, 016–018 |
| Bạn 5 | M3 – AI soát lỗi |

<!-- Có thể ghi tên GitHub của từng bạn vào cột "Phụ trách" nếu kho để Private -->
