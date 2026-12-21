/**
 * M0-Config.gs
 * Dự án: Web-app Hồ sơ KCS - Nghiệm thu công việc
 * Nội dung: hằng số tên bảng + hàm đọc bảng dùng chung cho các module khác.
 *
 * Quy ước mỗi bảng (mỗi trang tính):
 *   - Dòng 1 là tên cột (tiêu đề).
 *   - Từ dòng 2 trở đi là dữ liệu.
 *   - Dòng trống hoàn toàn sẽ được bỏ qua.
 *
 * (Bản sao từ dự án Apps Script của nhóm - KHÔNG thay đổi.)
 */

/** Tên 7 bảng dữ liệu - phải trùng đúng tên trang tính trong file Sheet. */
const SHEET = Object.freeze({
  CAU_HINH:        'CAU_HINH',
  NHAN_SU:         'NHAN_SU',
  HANG_MUC:        'HANG_MUC',
  LOAI_CONG_VIEC:  'LOAI_CONG_VIEC',
  DOT_NGHIEM_THU:  'DOT_NGHIEM_THU',
  MUC_KIEM_TRA:    'MUC_KIEM_TRA',
  NHAT_KY:         'NHAT_KY'
});

/** Tên 2 cột của bảng CAU_HINH (dạng Khóa - Giá trị). */
const CAU_HINH_COT = Object.freeze({
  KHOA:    'KHOA',
  GIA_TRI: 'GIA_TRI'
});


/**
 * Lấy trang tính theo tên. Báo lỗi rõ ràng nếu tên sai hoặc chưa tạo bảng.
 * @param {string} ten Tên bảng, ví dụ SHEET.NHAN_SU
 * @return {GoogleAppsScript.Spreadsheet.Sheet}
 */
function layBang_(ten) {
  const dsHopLe = Object.values(SHEET);

  if (!ten || dsHopLe.indexOf(ten) === -1) {
    throw new Error(
      'Tên bảng "' + ten + '" không hợp lệ. ' +
      'Chỉ dùng một trong các bảng: ' + dsHopLe.join(', ') + '.'
    );
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error(
      'Không tìm thấy file Google Sheet. ' +
      'Hãy mở Apps Script từ menu Tiện ích > Apps Script của file Sheet "Hồ sơ KCS".'
    );
  }

  const sh = ss.getSheetByName(ten);
  if (!sh) {
    throw new Error(
      'Chưa có bảng "' + ten + '" trong file "' + ss.getName() + '". ' +
      'Hãy tạo trang tính tên đúng là "' + ten + '" (chữ IN HOA, không dấu, có dấu gạch dưới).'
    );
  }
  return sh;
}


/**
 * Đọc một bảng, trả về danh sách dòng dạng đối tượng theo tên cột.
 * Ví dụ: [{ MA_NS: 'NS01', HO_TEN: 'Nguyễn Văn A', _dong: 2 }, ...]
 * Thuộc tính _dong = số dòng thật trên Sheet (dùng khi cần sửa/ghi lại).
 *
 * @param {string} ten Tên bảng, ví dụ SHEET.HANG_MUC
 * @return {Object[]} Danh sách dòng; bảng chỉ có tiêu đề thì trả về [].
 */
function docBang(ten) {
  const sh = layBang_(ten);
  const giaTri = sh.getDataRange().getValues();

  // Bảng trống hoàn toàn -> chưa có dòng tiêu đề
  const tieuDe = (giaTri[0] || []).map(function (c) { return String(c).trim(); });
  if (tieuDe.every(function (c) { return c === ''; })) {
    throw new Error(
      'Bảng "' + ten + '" chưa có dòng tiêu đề. ' +
      'Hãy nhập tên cột vào dòng 1 trước khi nhập dữ liệu.'
    );
  }

  // Kiểm tra tiêu đề trống ở giữa và tiêu đề trùng
  const daCo = {};
  tieuDe.forEach(function (c, i) {
    const cot = cotChu_(i + 1);
    if (c === '') {
      throw new Error('Bảng "' + ten + '": ô tiêu đề cột ' + cot + ' (dòng 1) đang trống.');
    }
    if (daCo[c]) {
      throw new Error('Bảng "' + ten + '": tên cột "' + c + '" bị trùng (cột ' + daCo[c] + ' và cột ' + cot + ').');
    }
    daCo[c] = cot;
  });

  // Chuyển từng dòng dữ liệu thành đối tượng
  const ketQua = [];
  for (let r = 1; r < giaTri.length; r++) {
    const dong = giaTri[r];
    const trong = dong.every(function (v) { return v === '' || v === null; });
    if (trong) continue;

    const obj = { _dong: r + 1 };
    tieuDe.forEach(function (c, i) { obj[c] = dong[i]; });
    ketQua.push(obj);
  }
  return ketQua;
}


/**
 * Đọc bảng CAU_HINH (2 cột KHOA | GIA_TRI), trả về đối tượng tra cứu.
 * Ví dụ: { TEN_DU_AN: 'Dự án mẫu ABC (giả định)', ... }
 * @return {Object}
 */
function docCauHinh() {
  const ds = docBang(SHEET.CAU_HINH);
  const ten = SHEET.CAU_HINH;

  if (ds.length === 0) return {};

  [CAU_HINH_COT.KHOA, CAU_HINH_COT.GIA_TRI].forEach(function (cot) {
    if (!(cot in ds[0])) {
      throw new Error(
        'Bảng "' + ten + '" thiếu cột "' + cot + '". ' +
        'Dòng 1 cần có 2 cột: ' + CAU_HINH_COT.KHOA + ' | ' + CAU_HINH_COT.GIA_TRI + '.'
      );
    }
  });

  const cauHinh = {};
  ds.forEach(function (d) {
    const khoa = String(d[CAU_HINH_COT.KHOA]).trim();
    if (khoa === '') {
      throw new Error('Bảng "' + ten + '" dòng ' + d._dong + ': cột ' + CAU_HINH_COT.KHOA + ' đang trống.');
    }
    if (khoa in cauHinh) {
      throw new Error('Bảng "' + ten + '" dòng ' + d._dong + ': khóa "' + khoa + '" bị trùng.');
    }
    cauHinh[khoa] = d[CAU_HINH_COT.GIA_TRI];
  });
  return cauHinh;
}


/** Đổi số cột thành chữ cột (1 -> A, 27 -> AA) để báo lỗi dễ hiểu. */
function cotChu_(n) {
  let s = '';
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}


/**
 * Hàm chạy thử: kiểm tra đủ 7 bảng, xem kết quả ở "Nhật ký thực thi".
 * Chọn hàm kiemTraM0 trên thanh công cụ rồi bấm Chạy.
 */
function kiemTraM0() {
  Object.values(SHEET).forEach(function (ten) {
    try {
      const ds = docBang(ten);
      Logger.log('✅ ' + ten + ': ' + ds.length + ' dòng dữ liệu');
    } catch (e) {
      Logger.log('❌ ' + e.message);
    }
  });

  try {
    Logger.log('CAU_HINH = ' + JSON.stringify(docCauHinh()));
  } catch (e) {
    Logger.log('❌ ' + e.message);
  }
}
