# Hướng dẫn cài đặt web app Hồ sơ KCS – Nghiệm thu công việc

## Bộ mã: nền M0 của nhóm + 3 phần mới

Dự án Apps Script **"Hồ sơ KCS-Nghiệm thu công việc xây dựng"** đã có sẵn 3 file nền M0. Bộ mã mới dùng lại chúng: cổng chung `api()`, hằng số `SHEET`, các hàm `docBang()`, `docCauHinh()`, `khoiTaoBang()`.

| File | Làm gì khi dán | Việc | Phần của |
|---|---|---|---|
| `M0-Config.gs` | **Giữ nguyên**, không sửa | Tên bảng, đọc bảng, đọc cấu hình | Trưởng nhóm |
| `M0-Api.gs` | **Thay** toàn bộ nội dung | Cổng `api()`: thêm 1 dòng gộp các hành động nghiệm thu | Trưởng nhóm |
| `M0-KhoiTao.gs` | **Thay** toàn bộ nội dung | Thêm 3 cột cho `DOT_NGHIEM_THU`, giữ dạng chữ cho cột ngày/giờ, menu thêm 2 mục | Trưởng nhóm |
| `M1-NghiemThu.gs` | **Tạo mới** | Lưu đợt, tự đánh số NT0001, kiểm tra quy tắc, nhật ký, danh mục, thống kê, nạp dữ liệu mẫu | Bạn 1 |
| `M2-InPdf.gs` | **Tạo mới** | Đổ dữ liệu vào mẫu 010, 016/017/018, 011 → PDF lên Drive | Bạn 3, Bạn 4 |
| `M3-AI.gs` | **Tạo mới** | Nhờ Claude soát lại đợt nghiệm thu | Bạn 5 |
| `Index.html` | **Tạo mới** (HTML) | 7 màn hình: Tổng quan, Danh sách đợt, Theo vị trí, Lịch, Nhập đợt, Danh mục, Nhật ký | Bạn 2 |

Mỗi chỗ đã sửa trong 2 file M0 đều có ghi chú `[Cập nhật]`, tìm nhanh bằng Ctrl+F.

**Hai file HTML đang có trong dự án:**
- `Phieu YCNT.html`: chứa hàm `dienMau010()`. Đây là mã `.gs` nhưng bị dán vào file HTML, nên sẽ **không chạy**. Hàm này còn đọc sheet `DuLieu`, mà Sheet của nhóm không có sheet này. Việc in Phiếu yêu cầu nghiệm thu nay do `M2-InPdf.gs` làm, nên có thể xoá file này. Nếu muốn giữ để tham khảo, đổi tên thành `Cu_PhieuYCNT.html`.
- `Phieu NTCVXD.html`: đang trống, có thể xoá.

## Các bước cài (khoảng 15 phút)

1. Mở dự án Apps Script **Hồ sơ KCS-Nghiệm thu công việc xây dựng**. Nếu file `M0-Config.gs` có dấu `*` cạnh tên (chưa lưu), bấm **Lưu** hoặc **Hoàn tác** trước.
2. Mở `M0-Api.gs`, bấm Ctrl+A rồi dán nội dung file `M0-Api.gs` mới vào. Làm tương tự với `M0-KhoiTao.gs`.
3. Tạo 3 file tập lệnh `M1-NghiemThu`, `M2-InPdf`, `M3-AI` (bấm **+ → Tập lệnh**) và 1 file HTML `Index` (bấm **+ → HTML**, tên đúng là `Index`). Dán nội dung tương ứng vào từng file.
4. Xử lý 2 file HTML cũ như ghi chú ở trên. Bấm **Lưu**. Quay lại Sheet và tải lại trang: menu **Hồ sơ KCS** sẽ có 3 mục.
5. Chọn **Hồ sơ KCS → Nạp danh mục mẫu + cấu hình in**, cấp quyền khi được hỏi. Lệnh này chạy `khoiTaoBang()` trước, rồi:
   - thêm 3 cột vào **cuối** sheet `DOT_NGHIEM_THU`: `GIO_BAT_DAU`, `GIO_KET_THUC`, `LINK_PDF` (cột cũ giữ nguyên);
   - thêm khoá `DIA_DIEM`, `GOI_THAU`, `NOI_KY`, `THU_MUC_PDF_ID` vào `CAU_HINH`;
   - nạp 3 loại công việc (VK, CT, BT) và 34 mục kiểm tra lấy từ biểu mẫu 016, 017, 018;
   - nạp 6 nhân sự và 2 hạng mục **tên giả** để chạy thử (chỉ khi bảng đang trống).
6. Điền cột `GIA_TRI` trong `CAU_HINH`: tên dự án, nhà thầu, CĐT, TVGS, địa điểm, gói thầu.
7. **Triển khai → Tùy chọn triển khai mới → Ứng dụng web**:
   - *Thực thi với tư cách:* **Người dùng truy cập ứng dụng web**. Nhờ vậy nhật ký ghi đúng email từng người.
   - *Người có quyền truy cập:* **Bất kỳ ai có Tài khoản Google**. Mỗi người dùng phải có quyền sửa Sheet.
   - Bấm Triển khai, chép **URL ứng dụng web** gửi nhóm.
8. Thư mục PDF: lần đầu bấm "Tạo PDF", máy tạo thư mục `HO_SO_NGHIEM_THU_PDF` trên Drive của người bấm. Hãy **chia sẻ thư mục đó cho cả nhóm** với quyền chỉnh sửa. ID thư mục đã được ghi vào `CAU_HINH`, nên các lần sau mọi người đều lưu vào cùng chỗ.
9. *(Không bắt buộc)* Bật AI soát lỗi: **Cài đặt dự án (bánh răng) → Thuộc tính tập lệnh → Thêm**, tên `ANTHROPIC_API_KEY`, giá trị là khoá lấy ở console.anthropic.com. Không dán khoá vào mã hay nhóm chat.

## Quy ước dữ liệu (đã chốt, không tự đổi)

- Ngày ghi dạng `2026-12-15`, giờ ghi dạng `08h30`.
- Mã đợt: `TIEN_TO_MA_DOT` + 4 số, ví dụ `NT0001`. Số biên bản lấy theo mã đợt: `NT0001/YCNT`, `NT0001/KT-VK`, `NT0001/NTCV`.
- `NHAN_SU.VAI_TRO`: `CHT` (chỉ huy trưởng), `KCS` (cán bộ kỹ thuật nhà thầu), `TVGS`, `CDT`, `KHAC`.
- Danh mục có `TRANG_THAI = Ngừng` sẽ bị ẩn khỏi màn hình nhập, nhưng dữ liệu cũ vẫn giữ.
- `KET_QUA_KIEM_TRA` lưu dạng JSON: `[{"ma":"VK-01","kq":"DAT","gc":""}]`, trong đó `kq` là `DAT`, `KHONG_DAT` hoặc `NA`.
- `LOAI_CONG_VIEC.THU_TU`: loại có số lớn hơn phải chờ các loại có số nhỏ hơn nghiệm thu đạt (cùng hạng mục và vị trí). Hiện VK = 1, CT = 1, BT = 2, nghĩa là đổ bê tông phải chờ ván khuôn và cốt thép đạt.
- Trạng thái đợt: `Nháp` → `Có lỗi` / `Đã kiểm tra` → `Đã xuất PDF`, hoặc `Đã huỷ`. Sửa một đợt đã in thì trạng thái quay về `Đã kiểm tra`, và nhật ký ghi "CẦN IN LẠI PDF".

## Máy tự kiểm tra những gì (không cần AI)

**Lỗi** (chặn in PDF):
- thiếu thông tin bắt buộc;
- ngày KCS sau ngày nghiệm thu;
- giờ sai dạng, hoặc giờ kết thúc trước giờ bắt đầu;
- người chọn làm đại diện TVGS không có vai trò TVGS;
- người KCS trùng với đại diện TVGS;
- còn mục kiểm tra chưa đánh giá;
- có mục "Không đạt" mà kết luận lại là "Đạt";
- chưa có Chỉ huy trưởng trong danh sách nhân sự.

**Cảnh báo** (vẫn cho in):
- sai trình tự công việc;
- trùng đợt đã nghiệm thu đạt;
- mục không đạt nhưng chưa ghi yêu cầu sửa chữa;
- ngày nghiệm thu là Chủ nhật.

## Kịch bản chạy thử (ngày 9–10)

1. Tạo đợt **Ván khuôn – Móng M1**, tích ô "Tất cả tiêu chí Đạt" (kết luận tự hiện Đạt), rồi Kiểm tra & lưu → trạng thái *Đã kiểm tra* → Tạo PDF.
2. Tạo đợt **Đổ bê tông – Móng M1** khi chưa có đợt Cốt thép → phải thấy cảnh báo trình tự.
3. Cố ý nhập sai: ngày KCS sau ngày nghiệm thu, giờ `7h`, một mục Không đạt nhưng kết luận Đạt → phải thấy đủ lỗi, nút Tạo PDF bị khoá.
4. Sửa vị trí của đợt đã in → trạng thái quay lại *Đã kiểm tra*, xem nhật ký.
5. So từng dòng của PDF với biên bản làm tay.

## Việc nên làm tiếp (theo wireframe)

- **Người ký theo thời gian bổ nhiệm**: thêm cột `TU_NGAY`, `DEN_NGAY`, `SO_QD` vào cuối `NHAN_SU`, rồi lọc theo ngày nghiệm thu.
- **Ảnh hiện trường** gắn với từng mục kiểm tra, lưu vào thư mục Drive của đợt.
- **In hàng loạt** kèm trang mục lục, và **tạo thư nháp Gmail** mời TVGS.
- Kiểm tra lại tên và số hiệu tiêu chuẩn trong `LOAI_CONG_VIEC.TIEU_CHUAN` theo hồ sơ dự án thật.
