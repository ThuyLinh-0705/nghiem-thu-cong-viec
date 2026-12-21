/**
 * M0-KhoiTao.gs
 * Dự án: Web-app Hồ sơ KCS - Nghiệm thu công việc
 * Nội dung: tạo 7 bảng dữ liệu + dòng tiêu đề + định dạng, chạy lại nhiều lần vẫn an toàn.
 *
 * Nguyên tắc AN TOÀN:
 *   - Bảng chưa có      -> tạo mới, ghi dòng tiêu đề.
 *   - Bảng đã có, trống -> ghi dòng tiêu đề.
 *   - Bảng đã có tiêu đề -> KHÔNG xóa, KHÔNG ghi đè; chỉ thêm cột còn thiếu vào bên phải.
 *   - Không bao giờ xóa dữ liệu hay cột có sẵn.
 *
 * Cần có file M0-Config.gs (hằng số SHEET, CAU_HINH_COT).
 * [Cập nhật] DOT_NGHIEM_THU thêm 3 cột cuối; thêm cột ngày/giờ vào COT_DANG_CHU; menu có thêm 2 mục.
 */


/**
 * Cấu trúc cột của 7 bảng (dòng 1 của mỗi trang tính).
 * Muốn thêm cột: thêm tên vào cuối danh sách rồi chạy lại khoiTaoBang().
 */
const CAU_TRUC = Object.freeze({
  CAU_HINH: [
    'KHOA', 'GIA_TRI', 'GHI_CHU'
  ],
  NHAN_SU: [
    'MA_NS', 'HO_TEN', 'CHUC_VU', 'DON_VI', 'EMAIL', 'SO_DIEN_THOAI',
    'VAI_TRO', 'TRANG_THAI'
  ],
  HANG_MUC: [
    'MA_HM', 'TEN_HM', 'VI_TRI', 'GHI_CHU', 'TRANG_THAI'
  ],
  LOAI_CONG_VIEC: [
    'MA_LCV', 'TEN_LCV', 'TIEU_CHUAN', 'THU_TU', 'TRANG_THAI'
  ],
  DOT_NGHIEM_THU: [
    'MA_DOT', 'MA_HM', 'MA_LCV', 'VI_TRI',
    'NGAY_KCS', 'NGUOI_KCS', 'NGAY_NGHIEM_THU', 'DAI_DIEN_TVGS',
    'KET_QUA_KIEM_TRA', 'KET_LUAN', 'TRANG_THAI', 'GHI_CHU',
    'NGUOI_TAO', 'NGAY_TAO',
    'GIO_BAT_DAU', 'GIO_KET_THUC', 'LINK_PDF'   // [Cập nhật] biên bản mẫu 011 cần giờ; LINK_PDF lưu file đã in
  ],
  MUC_KIEM_TRA: [
    'MA_MKT', 'MA_LCV', 'THU_TU', 'NOI_DUNG', 'YEU_CAU', 'PHUONG_PHAP', 'TRANG_THAI'
  ],
  NHAT_KY: [
    'THOI_GIAN', 'NGUOI_DUNG', 'HANH_DONG', 'BANG', 'MA_BAN_GHI', 'NOI_DUNG'
  ]
});

/** Các cột luôn để dạng chữ (giữ số 0 đầu, không tự đổi thành số/ngày). */
const COT_DANG_CHU = ['MA_NS', 'MA_HM', 'MA_LCV', 'MA_DOT', 'MA_MKT', 'SO_DIEN_THOAI', 'KHOA', 'MA_BAN_GHI',
  // [Cập nhật] ngày ghi 2026-12-15, giờ ghi 08h30, mã người: giữ nguyên dạng chữ
  'NGAY_KCS', 'NGAY_NGHIEM_THU', 'GIO_BAT_DAU', 'GIO_KET_THUC', 'NGUOI_KCS', 'DAI_DIEN_TVGS', 'NGAY_TAO'];

/** Giá trị mặc định cho CAU_HINH - chỉ ghi khi bảng CAU_HINH chưa có dữ liệu. */
const CAU_HINH_MAC_DINH = [
  ['TEN_DU_AN',    'Dự án mẫu ABC (giả định)',         'Tên dự án in trên biên bản'],
  ['TEN_NHA_THAU', 'Công ty Xây dựng mẫu ABC (giả định)', 'Tên nhà thầu thi công'],
  ['TEN_CDT',      '',                                 'Chưa xác định - nhập tên Chủ đầu tư'],
  ['TEN_TVGS',     '',                                 'Chưa xác định - nhập tên đơn vị TVGS'],
  ['TIEN_TO_MA_DOT', 'NT',                             'Tiền tố mã đợt nghiệm thu, ví dụ NT0001']
];


/**
 * KHỞI TẠO 7 BẢNG. Chọn hàm này rồi bấm Chạy.
 * @return {string[]} Báo cáo từng bảng.
 */
function khoiTaoBang() {
  const khoa = LockService.getDocumentLock();
  if (!khoa.tryLock(30000)) {
    throw new Error('Đang có người khác chạy khởi tạo. Vui lòng thử lại sau 30 giây.');
  }

  try {
    const ssActive = SpreadsheetApp.getActiveSpreadsheet();
    if (!ssActive) {
      throw new Error('Không tìm thấy file Sheet. Hãy mở Apps Script từ menu Tiện ích > Apps Script của file "Hồ sơ KCS".');
    }
    // Mở lại file theo ID để không phụ thuộc trang tính đang mở trên trình duyệt
    // (tránh lỗi "Không tìm thấy trang tính 0" khi trang đang mở đã bị xóa).
    const ss = SpreadsheetApp.openById(ssActive.getId());

    const baoCao = [];
    Object.keys(SHEET).forEach(function (k) {
      const ten = SHEET[k];
      const dsCot = CAU_TRUC[ten];
      if (!dsCot) {
        throw new Error('Thiếu cấu trúc cột cho bảng "' + ten + '" trong CAU_TRUC.');
      }
      baoCao.push(khoiTaoMotBang_(ss, ten, dsCot));
    });

    baoCao.push(ghiCauHinhMacDinh_(ss));

    // Không tự xóa trang tính mặc định - nếu không dùng, xóa tay trên Sheet.

    baoCao.forEach(function (d) { Logger.log(d); });
    return baoCao;

  } finally {
    khoa.releaseLock();
  }
}


/** Tạo hoặc bổ sung 1 bảng. Trả về 1 dòng báo cáo. */
function khoiTaoMotBang_(ss, ten, dsCot) {
  let sh = ss.getSheetByName(ten);
  let trangThai;

  if (!sh) {
    sh = ss.insertSheet(ten);
    sh.getRange(1, 1, 1, dsCot.length).setValues([dsCot]);
    trangThai = '🆕 ' + ten + ': đã tạo mới, ' + dsCot.length + ' cột.';

  } else if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, dsCot.length).setValues([dsCot]);
    trangThai = '✏️ ' + ten + ': bảng trống, đã ghi dòng tiêu đề.';

  } else {
    const soCot = Math.max(sh.getLastColumn(), 1);
    const tieuDe = sh.getRange(1, 1, 1, soCot).getValues()[0]
      .map(function (c) { return String(c).trim(); });
    const thieu = dsCot.filter(function (c) { return tieuDe.indexOf(c) === -1; });

    if (thieu.length) {
      sh.getRange(1, soCot + 1, 1, thieu.length).setValues([thieu]);
      trangThai = '➕ ' + ten + ': đã có, bổ sung ' + thieu.length + ' cột thiếu: ' + thieu.join(', ') + '.';
    } else {
      trangThai = '✅ ' + ten + ': đã đủ cột, không thay đổi.';
    }
  }

  dinhDangBang_(sh);
  return trangThai;
}


/** Định dạng: tiêu đề in đậm, nền xám, cố định dòng 1, cột mã dạng chữ, độ rộng vừa nội dung. */
function dinhDangBang_(sh) {
  const soCot = sh.getLastColumn();
  if (soCot === 0) return;

  sh.getRange(1, 1, 1, soCot)
    .setFontWeight('bold')
    .setBackground('#D9E2F3')
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle');
  sh.setFrozenRows(1);

  const tieuDe = sh.getRange(1, 1, 1, soCot).getValues()[0];
  tieuDe.forEach(function (c, i) {
    if (COT_DANG_CHU.indexOf(String(c).trim()) !== -1) {
      sh.getRange(2, i + 1, sh.getMaxRows() - 1, 1).setNumberFormat('@');
    }
  });

  sh.autoResizeColumns(1, soCot);
}


/** Ghi giá trị mặc định vào CAU_HINH nếu bảng chưa có dữ liệu. */
function ghiCauHinhMacDinh_(ss) {
  const sh = ss.getSheetByName(SHEET.CAU_HINH);
  if (sh.getLastRow() > 1) {
    return 'ℹ️ CAU_HINH: đã có dữ liệu, không ghi giá trị mặc định.';
  }

  const tieuDe = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0]
    .map(function (c) { return String(c).trim(); });
  const iKhoa = tieuDe.indexOf(CAU_HINH_COT.KHOA);
  const iGiaTri = tieuDe.indexOf(CAU_HINH_COT.GIA_TRI);
  const iGhiChu = tieuDe.indexOf('GHI_CHU');

  const dong = CAU_HINH_MAC_DINH.map(function (r) {
    const d = tieuDe.map(function () { return ''; });
    d[iKhoa] = r[0];
    d[iGiaTri] = r[1];
    if (iGhiChu !== -1) d[iGhiChu] = r[2];
    return d;
  });

  sh.getRange(2, 1, dong.length, tieuDe.length).setValues(dong);
  sh.autoResizeColumns(1, tieuDe.length);
  return '📝 CAU_HINH: đã ghi ' + dong.length + ' dòng cấu hình mặc định.';
}


/**
 * Thêm menu "Hồ sơ KCS" trên thanh menu của Sheet khi mở file.
 * Lưu ý: cả dự án chỉ được có MỘT hàm onOpen.
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Hồ sơ KCS')
    .addItem('Khởi tạo / kiểm tra 7 bảng', 'menuKhoiTao_')
    .addItem('Nạp danh mục mẫu + cấu hình in', 'caiDatBanDau')      // [Cập nhật] M1-NghiemThu.gs
    .addItem('Kiểm tra lại toàn bộ đợt', 'kiemTraToanBo')            // [Cập nhật] M1-NghiemThu.gs
    .addToUi();
}

/** Chạy khởi tạo từ menu và hiện thông báo kết quả. */
function menuKhoiTao_() {
  const ui = SpreadsheetApp.getUi();
  try {
    const baoCao = khoiTaoBang();
    ui.alert('Kết quả khởi tạo', baoCao.join('\n'), ui.ButtonSet.OK);
  } catch (e) {
    ui.alert('Lỗi khởi tạo', e.message, ui.ButtonSet.OK);
  }
}
