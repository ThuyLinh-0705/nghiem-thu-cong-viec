/**
 * M0-Api.gs
 * Dự án: Web-app Hồ sơ KCS - Nghiệm thu công việc
 * Nội dung: CỔNG CHUNG api() - giao diện chỉ gọi duy nhất hàm này.
 *
 *   Thành công:  { ok: true,  data: ... }
 *   Thất bại:    { ok: false, loi: '...' }
 *
 * Cách gọi từ giao diện (file HTML):
 *
 *   google.script.run
 *     .withSuccessHandler(function (kq) {
 *       if (kq.ok) { console.log(kq.data); }
 *       else       { alert('Lỗi: ' + kq.loi); }
 *     })
 *     .api('docBang', { ten: 'HANG_MUC' });
 *
 * Cần có file M0-Config.gs (hằng số SHEET, docBang, docCauHinh).
 * [Cập nhật] Gộp thêm các hành động nghiệm thu từ M1-NghiemThu.gs (apiNghiemThu_).
 */


/**
 * Danh sách hành động được phép gọi qua api().
 * Thêm chức năng mới: thêm 1 dòng  'tenHanhDong': function (thamSo) { ... }
 * Hành động không có trong danh sách này sẽ bị từ chối.
 */
function apiDanhSach_() {
  const coBan = {
    /** Kiểm tra kết nối. */
    ping: function () {
      return { thoiGian: dinhDangNgay_(new Date()) };
    },

    /** Đọc một bảng. thamSo: { ten: 'HANG_MUC' } */
    docBang: function (thamSo) {
      batBuoc_(thamSo, ['ten']);
      return docBang(thamSo.ten);
    },

    /** Đọc bảng CAU_HINH. */
    docCauHinh: function () {
      return docCauHinh();
    }
  };
  // [Cập nhật] Các hành động nghiệm thu: layDanhMuc, luuDot, taoPdf, aiSoatLoi... (xem M1-NghiemThu.gs)
  return Object.assign(coBan, apiNghiemThu_());
}


/**
 * CỔNG CHUNG - hàm duy nhất giao diện được gọi.
 * @param {string} hanhDong Tên hành động, ví dụ 'docBang'
 * @param {Object} [thamSo] Tham số kèm theo, ví dụ { ten: 'HANG_MUC' }
 * @return {{ok: boolean, data?: *, loi?: string}}
 */
function api(hanhDong, thamSo) {
  try {
    const ds = apiDanhSach_();

    if (!hanhDong || typeof hanhDong !== 'string') {
      throw new Error('Chưa truyền tên hành động. Ví dụ: api("docBang", { ten: "HANG_MUC" }).');
    }
    if (!Object.prototype.hasOwnProperty.call(ds, hanhDong)) {
      throw new Error(
        'Hành động "' + hanhDong + '" không tồn tại. ' +
        'Các hành động hợp lệ: ' + Object.keys(ds).join(', ') + '.'
      );
    }

    const data = ds[hanhDong](thamSo || {});
    return { ok: true, data: lamSach_(data) };

  } catch (e) {
    const loi = (e && e.message) ? e.message : String(e);
    console.error('[api] ' + hanhDong + ' | ' + JSON.stringify(thamSo || {}) + ' | ' + loi);
    return { ok: false, loi: loi };
  }
}


/**
 * Kiểm tra tham số bắt buộc, báo lỗi rõ nếu thiếu.
 * @param {Object} thamSo
 * @param {string[]} dsTen Danh sách tên tham số bắt buộc
 */
function batBuoc_(thamSo, dsTen) {
  const thieu = dsTen.filter(function (t) {
    return !thamSo || thamSo[t] === undefined || thamSo[t] === null || String(thamSo[t]).trim() === '';
  });
  if (thieu.length) {
    throw new Error('Thiếu tham số bắt buộc: ' + thieu.join(', ') + '.');
  }
}


/**
 * Làm sạch dữ liệu trước khi gửi ra giao diện.
 * google.script.run không gửi được kiểu Date -> đổi sang chữ dd/mm/yyyy.
 */
function lamSach_(v) {
  if (v instanceof Date) return dinhDangNgay_(v);
  if (Array.isArray(v)) return v.map(lamSach_);
  if (v && typeof v === 'object') {
    const kq = {};
    Object.keys(v).forEach(function (k) { kq[k] = lamSach_(v[k]); });
    return kq;
  }
  if (typeof v === 'function' || v === undefined) return null;
  return v;
}


/** Định dạng ngày dd/mm/yyyy; có giờ phút thì thêm HH:mm. */
function dinhDangNgay_(d) {
  if (isNaN(d.getTime())) return '';
  const tz = Session.getScriptTimeZone() || 'Asia/Ho_Chi_Minh';
  const coGio = d.getHours() !== 0 || d.getMinutes() !== 0;
  return Utilities.formatDate(d, tz, coGio ? 'dd/MM/yyyy HH:mm' : 'dd/MM/yyyy');
}


/**
 * Hàm chạy thử cổng api(). Xem kết quả ở "Nhật ký thực thi".
 */
function kiemTraApi() {
  Logger.log(JSON.stringify(api('ping')));
  Logger.log(JSON.stringify(api('docCauHinh')));
  Logger.log(JSON.stringify(api('docBang', { ten: SHEET.HANG_MUC })));
  Logger.log(JSON.stringify(api('docBang', {})));             // thiếu tham số -> ok:false
  Logger.log(JSON.stringify(api('xoaHet')));                  // hành động lạ -> ok:false
  Logger.log(JSON.stringify(api('thongKe')));                 // [Cập nhật] thử 1 hành động nghiệm thu
}
