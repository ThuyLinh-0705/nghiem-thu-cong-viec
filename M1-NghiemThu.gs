/**
 * M1-NghiemThu.gs
 * Dự án: Web-app Hồ sơ KCS - Nghiệm thu công việc
 * Nội dung: lưu đợt nghiệm thu, tự đánh số, kiểm tra quy tắc, nhật ký, danh mục, thống kê.
 *
 * Dựa trên phần nền M0 của nhóm:
 *  - M0-Config.gs : SHEET, layBang_(), docBang(), docCauHinh()
 *  - M0-Api.gs    : cổng chung api(hanhDong, thamSo). Các hành động của file này khai báo ở apiNghiemThu_().
 *  - M0-KhoiTao.gs: khoiTaoBang() tạo bảng + cột (đã thêm GIO_BAT_DAU, GIO_KET_THUC, LINK_PDF).
 * Đọc/ghi theo TÊN CỘT ở dòng 1. Mọi thay đổi đều ghi 1 dòng vào NHAT_KY.
 */

/* ===================== HẰNG SỐ ===================== */
const KHOA_CHINH = {
  NHAN_SU: 'MA_NS',
  HANG_MUC: 'MA_HM',
  LOAI_CONG_VIEC: 'MA_LCV',
  MUC_KIEM_TRA: 'MA_MKT',
  DOT_NGHIEM_THU: 'MA_DOT'
};
const TZ = 'Asia/Ho_Chi_Minh';
const TT = { NHAP: 'Nháp', CO_LOI: 'Có lỗi', DA_KT: 'Đã kiểm tra', DA_PDF: 'Đã xuất PDF', HUY: 'Đã huỷ' };
const NGUNG = 'Ngừng'; // TRANG_THAI của danh mục: để trống hoặc "Đang dùng" = dùng; "Ngừng" = ẩn

// Các cột màn hình được phép gửi lên khi lưu đợt
const COT_DOT_NHAP = ['MA_HM', 'MA_LCV', 'VI_TRI', 'NGAY_KCS', 'NGUOI_KCS', 'NGAY_NGHIEM_THU',
  'GIO_BAT_DAU', 'GIO_KET_THUC', 'DAI_DIEN_TVGS', 'KET_QUA_KIEM_TRA', 'KET_LUAN', 'GHI_CHU'];

/* ===================== MỞ WEB APP ===================== */
function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Nghiệm thu công việc')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * Các hành động của phần nghiệm thu, được gộp vào cổng chung api() ở M0-Api.gs.
 * Màn hình gọi: google.script.run.api('luuDot', {...})
 */
function apiNghiemThu_() {
  return {
    layDanhMuc: layDanhMuc,
    layDanhSachDot: layDanhSachDot,
    layDot: layDot,
    kiemTraDot: function (t) { return kiemTraDot(t); },
    luuDot: luuDot,
    huyDot: huyDot,
    luuDanhMuc: luuDanhMuc,
    thongKe: thongKe,
    layNhatKy: layNhatKy,
    taoPdf: taoPdf,        // M2-InPdf.gs
    aiSoatLoi: aiSoatLoi   // M3-AI.gs
  };
}

/* ===================== ĐỌC / GHI SHEET ===================== */
function sh_(ten) { return layBang_(ten); } // dùng hàm của M0-Config.gs

function tieuDe_(s) {
  return s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0].map(x => String(x).trim());
}

/** Chuẩn hoá giá trị đọc từ ô: Date -> chuỗi, chuỗi -> bỏ khoảng trắng thừa */
function chuan_(v) {
  if (v instanceof Date) {
    const coGio = v.getHours() || v.getMinutes() || v.getSeconds();
    return Utilities.formatDate(v, TZ, coGio ? 'yyyy-MM-dd HH:mm:ss' : 'yyyy-MM-dd');
  }
  if (typeof v === 'string') return v.trim();
  return v;
}

/**
 * Đọc cả bảng bằng docBang() của M0-Config.gs, rồi chuẩn hoá:
 * ngày -> 'yyyy-MM-dd' (để so sánh trước/sau), chuỗi -> bỏ khoảng trắng thừa.
 */
function docBang_(ten) {
  return docBang(ten).map(o => {
    Object.keys(o).forEach(k => { if (k !== '_dong') o[k] = chuan_(o[k]); });
    return o;
  });
}

/** Chặn chuỗi bị Sheets hiểu thành công thức (=, +, -, @ ở đầu) */
function anToan_(x) {
  if (typeof x === 'string' && /^[=+\-@]/.test(x)) return "'" + x;
  return x;
}

/** Ghi 1 object vào bảng: có _dong thì sửa dòng đó, không thì thêm dòng mới */
function ghiDong_(ten, obj) {
  const s = sh_(ten);
  const h = tieuDe_(s);
  const moi = h.map(k => (k && Object.prototype.hasOwnProperty.call(obj, k)) ? anToan_(obj[k] == null ? '' : obj[k]) : null);
  if (obj._dong) {
    const cu = s.getRange(obj._dong, 1, 1, h.length).getValues()[0];
    s.getRange(obj._dong, 1, 1, h.length).setValues([moi.map((x, i) => x === null ? cu[i] : x)]);
    return obj._dong;
  }
  const dong = s.getLastRow() + 1;
  s.getRange(dong, 1, 1, h.length).setValues([moi.map(x => x === null ? '' : x)]);
  return dong;
}

function cauHinh_() {
  const o = docCauHinh(); // M0-Config.gs
  Object.keys(o).forEach(k => { o[k] = chuan_(o[k]); });
  return o;
}

function dangDung_(r) { return String(r.TRANG_THAI || '').trim() !== NGUNG; }

function homNay_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function bayGio_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }

function nguoiDung_() {
  const email = Session.getActiveUser().getEmail() || '';
  if (!email) return 'Không rõ';
  const ns = docBang_(SHEET.NHAN_SU).find(n => String(n.EMAIL).toLowerCase() === email.toLowerCase());
  return ns ? ns.HO_TEN + ' (' + email + ')' : email;
}

/* ===================== NHẬT KÝ ===================== */
function ghiNhatKy_(hanhDong, bang, maBanGhi, noiDung) {
  ghiDong_(SHEET.NHAT_KY, {
    THOI_GIAN: bayGio_(),
    NGUOI_DUNG: nguoiDung_(),
    HANH_DONG: hanhDong,
    BANG: bang,
    MA_BAN_GHI: maBanGhi,
    NOI_DUNG: String(noiDung || '').slice(0, 4000)
  });
}

/** So sánh cũ/mới, trả "CỘT: cũ → mới; ..." */
function soSanh_(cu, moi, cacCot) {
  return cacCot.filter(k => String(cu[k] ?? '') !== String(moi[k] ?? ''))
    .map(k => k === 'KET_QUA_KIEM_TRA' ? 'KET_QUA_KIEM_TRA: (đã đổi)' : k + ': ' + (cu[k] || '∅') + ' → ' + (moi[k] || '∅'))
    .join('; ');
}

function layNhatKy(d) {
  let ds = docBang_(SHEET.NHAT_KY).reverse();
  if (d.maBanGhi) ds = ds.filter(r => String(r.MA_BAN_GHI).indexOf(d.maBanGhi) >= 0);
  return ds.slice(0, d.gioiHan || 200).map(r => { delete r._dong; return r; });
}

/* ===================== DANH MỤC ===================== */
/** Trả toàn bộ danh mục cho màn hình. tatCa=true để lấy cả dòng "Ngừng" (màn hình Danh mục) */
function layDanhMuc(d) {
  const loc = r => (d && d.tatCa) ? true : dangDung_(r);
  const lcv = docBang_(SHEET.LOAI_CONG_VIEC).filter(loc).sort((a, b) => (+a.THU_TU || 0) - (+b.THU_TU || 0));
  const muc = docBang_(SHEET.MUC_KIEM_TRA).filter(loc).sort((a, b) => (+a.THU_TU || 0) - (+b.THU_TU || 0));
  return {
    cauHinh: cauHinh_(),
    nhanSu: docBang_(SHEET.NHAN_SU).filter(loc),
    hangMuc: docBang_(SHEET.HANG_MUC).filter(loc),
    loaiCongViec: lcv,
    mucKiemTra: muc,
    nguoiDung: nguoiDung_(),
    homNay: homNay_()
  };
}

/** Thêm/sửa 1 dòng danh mục. d = {bang:'NHAN_SU', dong:{MA_NS:..., HO_TEN:...}} */
function luuDanhMuc(d) {
  const bang = d.bang;
  const khoa = KHOA_CHINH[bang];
  if (!khoa || bang === SHEET.DOT_NGHIEM_THU) throw new Error('Không sửa được bảng ' + bang + ' ở đây');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const dong = Object.assign({}, d.dong || {});
    delete dong._dong;
    // Mục kiểm tra: tự sinh mã nếu để trống, ví dụ VK-03
    if (bang === SHEET.MUC_KIEM_TRA && !dong.MA_MKT) {
      if (!dong.MA_LCV) throw new Error('Chọn loại công việc cho mục kiểm tra');
      const cung = docBang_(SHEET.MUC_KIEM_TRA).filter(r => r.MA_LCV === dong.MA_LCV);
      dong.MA_MKT = dong.MA_LCV + '-' + String(cung.length + 1).padStart(2, '0');
    }
    if (!dong[khoa]) throw new Error('Chưa nhập ' + khoa);
    const ds = docBang_(bang);
    const cu = ds.find(r => String(r[khoa]) === String(dong[khoa]));
    if (cu) {
      const cacCot = Object.keys(dong);
      ghiDong_(bang, Object.assign({ _dong: cu._dong }, dong));
      ghiNhatKy_('Sửa', bang, dong[khoa], soSanh_(cu, dong, cacCot));
    } else {
      ghiDong_(bang, dong);
      ghiNhatKy_('Thêm', bang, dong[khoa], JSON.stringify(dong));
    }
    return dong[khoa];
  } finally { lock.releaseLock(); }
}

/* ===================== ĐỢT NGHIỆM THU ===================== */
function docKetQua_(s) {
  if (!s) return [];
  try { const v = JSON.parse(s); return Array.isArray(v) ? v : []; } catch (e) { return []; }
}

function sinhMaDot_(dsDot) {
  const tien = String(cauHinh_().TIEN_TO_MA_DOT || 'NT');
  let max = 0;
  dsDot.forEach(r => {
    const ma = String(r.MA_DOT || '');
    if (ma.indexOf(tien) === 0) { const m = ma.slice(tien.length).match(/^(\d+)$/); if (m) max = Math.max(max, +m[1]); }
  });
  return tien + String(max + 1).padStart(4, '0');
}

/** Danh sách đợt, lọc theo {tuKhoa, trangThai, maLcv, maHm, coHuy} */
function layDanhSachDot(d) {
  const tk = String(d.tuKhoa || '').toLowerCase();
  return docBang_(SHEET.DOT_NGHIEM_THU)
    .filter(r => d.coHuy || r.TRANG_THAI !== TT.HUY)
    .filter(r => !d.trangThai || r.TRANG_THAI === d.trangThai)
    .filter(r => !d.maLcv || r.MA_LCV === d.maLcv)
    .filter(r => !d.maHm || r.MA_HM === d.maHm)
    .filter(r => !tk || [r.MA_DOT, r.VI_TRI, r.GHI_CHU].join(' ').toLowerCase().indexOf(tk) >= 0)
    .sort((a, b) => String(b.NGAY_NGHIEM_THU).localeCompare(String(a.NGAY_NGHIEM_THU)))
    .map(r => { r.KET_QUA_KIEM_TRA = docKetQua_(r.KET_QUA_KIEM_TRA); return r; });
}

function timDot_(maDot) {
  const r = docBang_(SHEET.DOT_NGHIEM_THU).find(x => String(x.MA_DOT) === String(maDot));
  if (!r) throw new Error('Không tìm thấy đợt ' + maDot);
  r.KET_QUA_KIEM_TRA = docKetQua_(r.KET_QUA_KIEM_TRA);
  return r;
}

function layDot(d) {
  const r = timDot_(d.MA_DOT);
  r.nhatKy = layNhatKy({ maBanGhi: d.MA_DOT, gioiHan: 30 });
  return r;
}

/* ---------- Kiểm tra quy tắc (không cần AI) ---------- */
function phut_(g) {
  const m = /^(\d{1,2})h(\d{2})$/.exec(String(g || '').trim());
  if (!m || +m[1] > 23 || +m[2] > 59) return null;
  return (+m[1]) * 60 + (+m[2]);
}
function laNgay_(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')); }

/**
 * Trả {loi:[...], canhBao:[...]}. Lỗi = không cho in PDF. Cảnh báo = vẫn cho in nhưng nên xem lại.
 * dm (tuỳ chọn) để dùng lại danh mục đã đọc khi kiểm tra hàng loạt.
 */
function kiemTraDot(d, dm, dsDot) {
  dm = dm || layDanhMuc();
  dsDot = dsDot || docBang_(SHEET.DOT_NGHIEM_THU);
  const loi = [], cb = [];
  const ns = ma => dm.nhanSu.find(n => n.MA_NS === ma);

  // 1. Thông tin bắt buộc
  const batBuoc = { MA_HM: 'Hạng mục', MA_LCV: 'Loại công việc', VI_TRI: 'Vị trí', NGAY_KCS: 'Ngày KCS',
    NGUOI_KCS: 'Người KCS', NGAY_NGHIEM_THU: 'Ngày nghiệm thu', GIO_BAT_DAU: 'Giờ bắt đầu',
    GIO_KET_THUC: 'Giờ kết thúc', DAI_DIEN_TVGS: 'Đại diện TVGS', KET_LUAN: 'Kết luận' };
  Object.keys(batBuoc).forEach(k => { if (!String(d[k] || '').trim()) loi.push('Chưa nhập ' + batBuoc[k] + '.'); });

  // 2. Danh mục phải tồn tại
  if (d.MA_HM && !dm.hangMuc.some(h => h.MA_HM === d.MA_HM)) loi.push('Hạng mục ' + d.MA_HM + ' không có trong danh mục.');
  const lcv = dm.loaiCongViec.find(l => l.MA_LCV === d.MA_LCV);
  if (d.MA_LCV && !lcv) loi.push('Loại công việc ' + d.MA_LCV + ' không có trong danh mục.');

  // 3. Ngày, giờ
  if (d.NGAY_KCS && !laNgay_(d.NGAY_KCS)) loi.push('Ngày KCS phải dạng năm-tháng-ngày, ví dụ 2026-12-15.');
  if (d.NGAY_NGHIEM_THU && !laNgay_(d.NGAY_NGHIEM_THU)) loi.push('Ngày nghiệm thu phải dạng năm-tháng-ngày.');
  if (laNgay_(d.NGAY_KCS) && laNgay_(d.NGAY_NGHIEM_THU) && d.NGAY_KCS > d.NGAY_NGHIEM_THU)
    loi.push('Ngày KCS (' + d.NGAY_KCS + ') sau ngày nghiệm thu (' + d.NGAY_NGHIEM_THU + '). Nhà thầu phải tự kiểm tra trước.');
  const g1 = phut_(d.GIO_BAT_DAU), g2 = phut_(d.GIO_KET_THUC);
  if (d.GIO_BAT_DAU && g1 === null) loi.push('Giờ bắt đầu phải ghi dạng 08h30.');
  if (d.GIO_KET_THUC && g2 === null) loi.push('Giờ kết thúc phải ghi dạng 10h00.');
  if (g1 !== null && g2 !== null && g2 <= g1) loi.push('Giờ kết thúc phải sau giờ bắt đầu.');
  if (laNgay_(d.NGAY_NGHIEM_THU)) {
    const t = new Date(d.NGAY_NGHIEM_THU + 'T00:00:00').getDay();
    if (t === 0) cb.push('Ngày nghiệm thu rơi vào Chủ nhật – kiểm tra lại.');
  }

  // 4. Người tham gia
  const kcs = ns(d.NGUOI_KCS), tv = ns(d.DAI_DIEN_TVGS);
  if (d.NGUOI_KCS && !kcs) loi.push('Người KCS không có trong danh sách nhân sự (hoặc đã ngừng).');
  if (d.DAI_DIEN_TVGS && !tv) loi.push('Đại diện TVGS không có trong danh sách nhân sự (hoặc đã ngừng).');
  if (kcs && ['KCS', 'CHT'].indexOf(String(kcs.VAI_TRO).toUpperCase()) < 0)
    cb.push(kcs.HO_TEN + ' có vai trò "' + kcs.VAI_TRO + '", không phải KCS/Chỉ huy trưởng của nhà thầu.');
  if (tv && String(tv.VAI_TRO).toUpperCase() !== 'TVGS')
    loi.push(tv.HO_TEN + ' không phải người của Tư vấn giám sát (VAI_TRO phải là TVGS).');
  if (kcs && tv && kcs.MA_NS === tv.MA_NS) loi.push('Người KCS và đại diện TVGS không được là một người.');
  if (!dm.nhanSu.some(n => String(n.VAI_TRO).toUpperCase() === 'CHT'))
    loi.push('Chưa có Chỉ huy trưởng (VAI_TRO = CHT) đang làm việc trong NHAN_SU.');

  // 5. Kết quả kiểm tra từng mục
  const kq = Array.isArray(d.KET_QUA_KIEM_TRA) ? d.KET_QUA_KIEM_TRA : docKetQua_(d.KET_QUA_KIEM_TRA);
  if (lcv) {
    const cacMuc = dm.mucKiemTra.filter(m => m.MA_LCV === d.MA_LCV);
    if (!cacMuc.length) cb.push('Loại công việc ' + d.MA_LCV + ' chưa có mục kiểm tra trong MUC_KIEM_TRA.');
    const chuaCo = cacMuc.filter(m => !kq.some(x => x.ma === m.MA_MKT && x.kq));
    if (chuaCo.length) loi.push('Còn ' + chuaCo.length + ' mục kiểm tra chưa đánh giá: ' + chuaCo.map(m => m.THU_TU + '. ' + m.NOI_DUNG).join('; ') + '.');
    const khongDat = kq.filter(x => x.kq === 'KHONG_DAT');
    if (khongDat.length && d.KET_LUAN === 'Đạt') loi.push('Có ' + khongDat.length + ' mục "Không đạt" nhưng kết luận lại là "Đạt".');
    if (!khongDat.length && d.KET_LUAN === 'Không đạt' && kq.length) cb.push('Không có mục nào "Không đạt" nhưng kết luận là "Không đạt" – ghi rõ lý do vào ghi chú mục.');
    khongDat.filter(x => !String(x.gc || '').trim()).forEach(x => cb.push('Mục ' + x.ma + ' không đạt nhưng chưa ghi yêu cầu sửa chữa.'));
  }

  // 6. Trình tự công việc: loại có THU_TU lớn hơn cần các loại THU_TU nhỏ hơn đã đạt (cùng hạng mục + vị trí)
  if (lcv && d.MA_HM && d.VI_TRI && laNgay_(d.NGAY_NGHIEM_THU)) {
    const viTri = String(d.VI_TRI).trim().toLowerCase();
    const cungCho = dsDot.filter(r => r.MA_HM === d.MA_HM && String(r.VI_TRI).trim().toLowerCase() === viTri
      && r.TRANG_THAI !== TT.HUY && String(r.MA_DOT) !== String(d.MA_DOT || ''));
    dm.loaiCongViec.filter(l => (+l.THU_TU || 0) < (+lcv.THU_TU || 0)).forEach(l => {
      const xong = cungCho.some(r => r.MA_LCV === l.MA_LCV && r.KET_LUAN === 'Đạt' && String(r.NGAY_NGHIEM_THU) <= d.NGAY_NGHIEM_THU);
      if (!xong) cb.push('Trình tự: "' + l.TEN_LCV + '" ở ' + d.VI_TRI + ' chưa nghiệm thu đạt trước ngày ' + d.NGAY_NGHIEM_THU + '.');
    });
    const trung = cungCho.filter(r => r.MA_LCV === d.MA_LCV && r.KET_LUAN === 'Đạt');
    if (trung.length) cb.push('Đã có đợt ' + trung.map(r => r.MA_DOT).join(', ') + ' nghiệm thu đạt cùng công việc, cùng vị trí. Có bị trùng không?');
  }
  return { loi: loi, canhBao: cb };
}

/* ---------- Lưu đợt ---------- */
/**
 * d = {MA_DOT?, ...COT_DOT_NHAP, nhap:true|false}
 * nhap=true: lưu nháp, không chặn lỗi. nhap=false: kiểm tra rồi lưu, trạng thái theo kết quả kiểm tra.
 */
function luuDot(d) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const dm = layDanhMuc();
    const dsDot = docBang_(SHEET.DOT_NGHIEM_THU);
    const moi = {};
    COT_DOT_NHAP.forEach(k => { if (k in d) moi[k] = d[k]; });
    if (Array.isArray(moi.KET_QUA_KIEM_TRA)) moi.KET_QUA_KIEM_TRA = JSON.stringify(moi.KET_QUA_KIEM_TRA);
    ['VI_TRI', 'GIO_BAT_DAU', 'GIO_KET_THUC', 'GHI_CHU'].forEach(k => { if (typeof moi[k] === 'string') moi[k] = moi[k].trim(); });

    const kt = kiemTraDot(Object.assign({ MA_DOT: d.MA_DOT }, moi), dm, dsDot);
    moi.TRANG_THAI = d.nhap ? TT.NHAP : (kt.loi.length ? TT.CO_LOI : TT.DA_KT);

    let ma = d.MA_DOT;
    if (ma) {
      const cu = dsDot.find(r => String(r.MA_DOT) === String(ma));
      if (!cu) throw new Error('Không tìm thấy đợt ' + ma);
      if (cu.TRANG_THAI === TT.HUY) throw new Error('Đợt ' + ma + ' đã huỷ, không sửa được.');
      const thayDoi = soSanh_(cu, moi, COT_DOT_NHAP);
      ghiDong_(SHEET.DOT_NGHIEM_THU, Object.assign({ _dong: cu._dong }, moi));
      ghiNhatKy_(d.nhap ? 'Lưu nháp' : 'Sửa + kiểm tra', SHEET.DOT_NGHIEM_THU, ma,
        (thayDoi || 'Không đổi dữ liệu') + ' | Trạng thái: ' + cu.TRANG_THAI + ' → ' + moi.TRANG_THAI +
        (cu.TRANG_THAI === TT.DA_PDF && thayDoi ? ' | CẦN IN LẠI PDF' : ''));
    } else {
      ma = sinhMaDot_(dsDot);
      moi.MA_DOT = ma;
      moi.NGUOI_TAO = nguoiDung_();
      moi.NGAY_TAO = bayGio_();
      ghiDong_(SHEET.DOT_NGHIEM_THU, moi);
      ghiNhatKy_('Tạo mới', SHEET.DOT_NGHIEM_THU, ma, moi.MA_LCV + ' · ' + moi.VI_TRI + ' · ' + moi.NGAY_NGHIEM_THU + ' | ' + moi.TRANG_THAI);
    }
    return { MA_DOT: ma, TRANG_THAI: moi.TRANG_THAI, kiemTra: kt };
  } finally { lock.releaseLock(); }
}

function huyDot(d) {
  const cu = timDot_(d.MA_DOT);
  if (!String(d.lyDo || '').trim()) throw new Error('Nhập lý do huỷ.');
  ghiDong_(SHEET.DOT_NGHIEM_THU, { _dong: cu._dong, TRANG_THAI: TT.HUY });
  ghiNhatKy_('Huỷ', SHEET.DOT_NGHIEM_THU, cu.MA_DOT, 'Lý do: ' + d.lyDo + ' | Trạng thái cũ: ' + cu.TRANG_THAI);
  return true;
}

/* ===================== THỐNG KÊ (màn hình Tổng quan) ===================== */
function thongKe() {
  const ds = docBang_(SHEET.DOT_NGHIEM_THU).filter(r => r.TRANG_THAI !== TT.HUY);
  const hn = homNay_();
  const dem = {}; Object.keys(TT).forEach(k => dem[TT[k]] = 0);
  ds.forEach(r => { dem[r.TRANG_THAI] = (dem[r.TRANG_THAI] || 0) + 1; });
  const theoLoai = {};
  ds.forEach(r => { theoLoai[r.MA_LCV] = (theoLoai[r.MA_LCV] || 0) + 1; });
  const gon = r => ({ MA_DOT: r.MA_DOT, MA_LCV: r.MA_LCV, VI_TRI: r.VI_TRI, NGAY_NGHIEM_THU: r.NGAY_NGHIEM_THU, TRANG_THAI: r.TRANG_THAI });
  return {
    tong: ds.length,
    theoTrangThai: dem,
    theoLoai: theoLoai,
    khongDat: ds.filter(r => r.KET_LUAN === 'Không đạt').length,
    sapToi: ds.filter(r => String(r.NGAY_NGHIEM_THU) >= hn).sort((a, b) => String(a.NGAY_NGHIEM_THU).localeCompare(String(b.NGAY_NGHIEM_THU))).slice(0, 10).map(gon),
    quaHan: ds.filter(r => String(r.NGAY_NGHIEM_THU) < hn && r.TRANG_THAI !== TT.DA_PDF).map(gon)
  };
}

/* ===================== CÀI ĐẶT BAN ĐẦU (chạy 1 lần từ menu) ===================== */
function caiDatBanDau() {
  // 1-2. Tạo/bổ sung cột + để cột mã, ngày, giờ ở dạng chữ: dùng khoiTaoBang() của M0-KhoiTao.gs
  khoiTaoBang();

  // 3. Thêm khoá cấu hình còn thiếu
  const ch = cauHinh_();
  [['DIA_DIEM', '', 'Địa điểm xây dựng in trên biên bản'],
   ['GOI_THAU', '', 'Tên/số gói thầu in trên biên bản'],
   ['NOI_KY', 'TP. Hồ Chí Minh', 'Nơi ký biên bản, ví dụ "TP. Hồ Chí Minh"'],
   ['THU_MUC_PDF_ID', '', 'Để trống: máy tự tạo thư mục PDF trên Drive và ghi ID vào đây']
  ].forEach(r => { if (!(r[0] in ch)) ghiDong_(SHEET.CAU_HINH, { KHOA: r[0], GIA_TRI: r[1], GHI_CHU: r[2] }); });

  // 4. Dữ liệu mẫu (chỉ thêm khi bảng còn trống)
  if (!docBang_(SHEET.LOAI_CONG_VIEC).length) napLoaiCongViecMau_();
  if (!docBang_(SHEET.NHAN_SU).length) napNhanSuMau_();
  if (!docBang_(SHEET.HANG_MUC).length) napHangMucMau_();

  ghiNhatKy_('Cài đặt', '—', '—', 'Chạy cài đặt ban đầu');
  const tb = 'Đã cài đặt xong. Nhập tên dự án, nhà thầu, CĐT, TVGS ở sheet CAU_HINH, rồi Triển khai web app.';
  try { SpreadsheetApp.getUi().alert(tb); } catch (e) { console.log(tb); } // chạy từ trình soạn mã thì không có hộp thoại
}

/** 3 loại công việc + mục kiểm tra lấy theo biểu mẫu 016, 017, 018 của nhóm */
function napLoaiCongViecMau_() {
  const LCV = [
    ['VK', 'Công tác ván khuôn', 'TCVN 4453:1995 Kết cấu bê tông và BTCT toàn khối – Quy phạm thi công và nghiệm thu', 1],
    ['CT', 'Gia công, lắp dựng cốt thép', 'TCVN 4453:1995; TCVN 1651:2018 Thép cốt bê tông', 1],
    ['BT', 'Công tác đổ bê tông', 'TCVN 4453:1995; TCVN 3105:2022 Lấy mẫu, chế tạo và bảo dưỡng mẫu thử', 2]
  ];
  LCV.forEach(r => ghiDong_(SHEET.LOAI_CONG_VIEC, { MA_LCV: r[0], TEN_LCV: r[1], TIEU_CHUAN: r[2], THU_TU: r[3], TRANG_THAI: 'Đang dùng' }));

  const MUC = {
    VK: ['Vật liệu làm ván khuôn, cây chống, giàn giáo', 'Biện pháp thi công ván khuôn, cây chống, giàn giáo',
      'Sự ổn định và vững chắc của sàn thao tác', 'Vệ sinh ván khuôn', 'Công tác chống dính bề mặt ván khuôn',
      'Vị trí, kích thước hình học', 'Độ lệch tim trục', 'Cao độ đáy ván khuôn',
      'Sự ổn định, vững chắc của hệ thống ván khuôn cây chống', 'Độ phẳng, thẳng, kín khít, an toàn lao động',
      'Tuân thủ biện pháp thi công đã trình'],
    CT: ['Đường kính, chiều dài, chủng loại, số lượng', 'Vệ sinh: bề mặt sạch, không gỉ, không vẩy sắt',
      'Thanh thép đã được duỗi thẳng', 'Sai lệch chiều dài cốt thép chịu lực', 'Bán kính móc uốn, sai lệch vị trí móc uốn',
      'Chiều dài neo theo quy định', 'Thép chịu lực: vị trí lắp đặt, chủng loại, số lượng, đường kính',
      'Biện pháp nối (hàn, buộc...)', 'Vị trí, chiều dài mối nối', 'Cốt đai: vị trí, chủng loại, số lượng, đường kính',
      'Khoảng cách đai', 'Liên kết cốt đai với thép chủ', 'Chiều dày lớp bê tông bảo vệ, loại con kê',
      'Cốt thép chờ, cốt thép gia cường', 'Tình trạng vững chắc của khung cốt thép'],
    BT: ['Biện pháp đổ bê tông được duyệt', 'Vị trí tạo mạch ngừng', 'Quá trình đổ bê tông',
      'Cao độ dừng đổ bê tông', 'Làm mặt bê tông', 'Lấy mẫu bê tông (số tổ mẫu, ký hiệu, độ sụt)',
      'Bảo dưỡng bê tông (phương pháp, thời gian bắt đầu)', 'Bề mặt bê tông sau khi đổ']
  };
  const PP = { VK: 'Quan sát, đo bằng thước, máy toàn đạc/thủy bình', CT: 'Quan sát, đo bằng thước, thước kẹp', BT: 'Quan sát, kiểm tra hồ sơ, đo độ sụt' };
  Object.keys(MUC).forEach(lcv => MUC[lcv].forEach((nd, i) => ghiDong_(SHEET.MUC_KIEM_TRA, {
    MA_MKT: lcv + '-' + String(i + 1).padStart(2, '0'), MA_LCV: lcv, THU_TU: i + 1, NOI_DUNG: nd,
    YEU_CAU: 'Theo bản vẽ thiết kế được duyệt và tiêu chuẩn áp dụng', PHUONG_PHAP: PP[lcv], TRANG_THAI: 'Đang dùng'
  })));
}

/** Nhân sự GIẢ để chạy thử – thay bằng người thật khi dùng chính thức */
function napNhanSuMau_() {
  [['NS01', 'Nguyễn Văn An', 'Chỉ huy trưởng', 'Nhà thầu thi công', 'CHT'],
   ['NS02', 'Trần Văn Bình', 'Cán bộ kỹ thuật', 'Nhà thầu thi công', 'KCS'],
   ['NS03', 'Lê Thị Cúc', 'Cán bộ kỹ thuật', 'Nhà thầu thi công', 'KCS'],
   ['NS04', 'Phạm Văn Dũng', 'Trưởng đoàn TVGS', 'Tư vấn giám sát', 'TVGS'],
   ['NS05', 'Hoàng Văn Em', 'Cán bộ TVGS', 'Tư vấn giám sát', 'TVGS'],
   ['NS06', 'Đỗ Thị Hoa', 'Cán bộ QLDA', 'Chủ đầu tư', 'CDT']
  ].forEach(r => ghiDong_(SHEET.NHAN_SU, { MA_NS: r[0], HO_TEN: r[1], CHUC_VU: r[2], DON_VI: r[3], EMAIL: '', SO_DIEN_THOAI: '', VAI_TRO: r[4], TRANG_THAI: 'Đang dùng' }));
}

function napHangMucMau_() {
  [['HM01', 'Móng khối nhà chính', 'Trục 1–6 / A–D'],
   ['HM02', 'Cột, dầm, sàn tầng 1', 'Trục 1–6 / A–D']
  ].forEach(r => ghiDong_(SHEET.HANG_MUC, { MA_HM: r[0], TEN_HM: r[1], VI_TRI: r[2], GHI_CHU: '', TRANG_THAI: 'Đang dùng' }));
}

/** Menu: chạy lại kiểm tra cho mọi đợt chưa in, cập nhật trạng thái */
function kiemTraToanBo() {
  const dm = layDanhMuc(), ds = docBang_(SHEET.DOT_NGHIEM_THU);
  let n = 0;
  ds.filter(r => r.TRANG_THAI === TT.CO_LOI || r.TRANG_THAI === TT.DA_KT).forEach(r => {
    const kt = kiemTraDot(r, dm, ds);
    const tt = kt.loi.length ? TT.CO_LOI : TT.DA_KT;
    if (tt !== r.TRANG_THAI) { ghiDong_(SHEET.DOT_NGHIEM_THU, { _dong: r._dong, TRANG_THAI: tt }); ghiNhatKy_('Kiểm tra lại', SHEET.DOT_NGHIEM_THU, r.MA_DOT, r.TRANG_THAI + ' → ' + tt); n++; }
  });
  SpreadsheetApp.getUi().alert('Đã kiểm tra lại. Số đợt đổi trạng thái: ' + n);
}
