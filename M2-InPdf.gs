/**
 * M2-InPdf.gs – đổ dữ liệu 1 đợt vào 3 mẫu biên bản và xuất 1 file PDF lên Google Drive.
 *  YCNT : Phiếu yêu cầu nghiệm thu            (Mẫu số 010)
 *  KT   : Biên bản kiểm tra theo loại công việc (Mẫu số 016 / 017 / 018)
 *  NTCV : Biên bản nghiệm thu công việc XD     (Mẫu số 011)
 * Cách làm: dựng HTML khổ A4 -> Apps Script đổi sang PDF. Không cần file Google Docs mẫu.
 * Cần: M0-Config.gs (SHEET), M1-NghiemThu.gs (timDot_, layDanhMuc, kiemTraDot, ghiDong_, ghiNhatKy_).
 */

const MAU_KT = { VK: 'Mẫu số 016', CT: 'Mẫu số 017', BT: 'Mẫu số 018' };

/**
 * d = {MA_DOT, vanBan:['YCNT','KT','NTCV']} -> {ten, base64, html, url, loiLuu, canhBao}
 * [Cập nhật] PDF luôn được gửi thẳng về web app (base64) để tải về máy, không cần quyền Drive.
 * Lưu bản sao lên Drive chỉ là "cố gắng": người dùng không có quyền vào thư mục chung thì bỏ qua, không báo lỗi.
 */
function taoPdf(d) {
  const dot = timDot_(d.MA_DOT);
  if (dot.TRANG_THAI === TT.HUY) throw new Error('Đợt đã huỷ.');
  const dm = layDanhMuc();
  const kt = kiemTraDot(dot, dm);
  if (kt.loi.length) throw new Error('Còn ' + kt.loi.length + ' lỗi, chưa in được: ' + kt.loi.join(' '));

  const vanBan = (d.vanBan && d.vanBan.length) ? d.vanBan : ['YCNT', 'KT', 'NTCV'];
  const ctx = boiCanh_(dot, dm);
  const trang = vanBan.map(v => ({ YCNT: htmlYCNT_, KT: htmlKT_, NTCV: htmlNTCV_ }[v])(ctx)).filter(Boolean);
  const html = '<html><head><meta charset="utf-8"><style>' + CSS_IN + '</style></head><body>' +
    trang.join('<div class="ngat"></div>') + '</body></html>';

  const ten = (dot.MA_DOT + '_' + ctx.lcv.MA_LCV + '_' + dot.VI_TRI + '_' + Utilities.formatDate(new Date(), TZ, 'yyyyMMdd-HHmm'))
    .replace(/[\\/:*?"<>|]+/g, '-') + '.pdf';
  const pdf = Utilities.newBlob(html, 'text/html', 'tam.html').getAs('application/pdf').setName(ten);

  // Lưu bản sao lên Drive nếu được; không được thì vẫn trả PDF về web app để tải
  let url = '', loiLuu = '';
  try { url = thuMucPdf_().createFile(pdf).getUrl(); }
  catch (e) { loiLuu = 'Không lưu được bản sao lên Drive (' + (e.message || e) + '). PDF vẫn tải về máy bình thường.'; }

  const capNhat = { _dong: dot._dong, TRANG_THAI: TT.DA_PDF };
  if (url) capNhat.LINK_PDF = url;
  ghiDong_(SHEET.DOT_NGHIEM_THU, capNhat);
  ghiNhatKy_('Tạo PDF', SHEET.DOT_NGHIEM_THU, dot.MA_DOT, ten + ' | ' + vanBan.join(', ') + (url ? ' | đã lưu Drive' : ' | chỉ tải về máy'));
  return { ten: ten, base64: Utilities.base64Encode(pdf.getBytes()), html: html, url: url, loiLuu: loiLuu, canhBao: kt.canhBao };
}

/** Thư mục lưu PDF: lấy từ CAU_HINH.THU_MUC_PDF_ID, chưa có thì tạo mới và ghi lại ID */
function thuMucPdf_() {
  const ch = docBang_(SHEET.CAU_HINH);
  const dong = ch.find(r => r.KHOA === 'THU_MUC_PDF_ID');
  if (dong && dong.GIA_TRI) {
    // [Cập nhật] Có ID mà không mở được (thường do người dùng chưa được chia sẻ thư mục):
    // báo lỗi để bỏ qua bước lưu Drive, KHÔNG tạo thư mục mới đè lên ID chung của nhóm.
    try { return DriveApp.getFolderById(dong.GIA_TRI); }
    catch (e) { throw new Error('chưa có quyền vào thư mục PDF chung, nhờ chủ Sheet chia sẻ thư mục HO_SO_NGHIEM_THU_PDF'); }
  }
  const f = DriveApp.createFolder('HO_SO_NGHIEM_THU_PDF');
  if (dong) ghiDong_(SHEET.CAU_HINH, { _dong: dong._dong, GIA_TRI: f.getId() });
  else ghiDong_(SHEET.CAU_HINH, { KHOA: 'THU_MUC_PDF_ID', GIA_TRI: f.getId(), GHI_CHU: 'Thư mục lưu PDF (máy tự tạo)' });
  return f;
}

/* ---------------- Chuẩn bị dữ liệu chung cho 3 mẫu ---------------- */
function boiCanh_(dot, dm) {
  const ns = ma => dm.nhanSu.find(n => n.MA_NS === ma) || { HO_TEN: '', CHUC_VU: '' };
  const lcv = dm.loaiCongViec.find(l => l.MA_LCV === dot.MA_LCV) || {};
  const hm = dm.hangMuc.find(h => h.MA_HM === dot.MA_HM) || {};
  const muc = dm.mucKiemTra.filter(m => m.MA_LCV === dot.MA_LCV);
  const kq = {}; (dot.KET_QUA_KIEM_TRA || []).forEach(x => kq[x.ma] = x);
  return {
    dot: dot, ch: dm.cauHinh, lcv: lcv, hm: hm, muc: muc, kq: kq,
    kcs: ns(dot.NGUOI_KCS), tvgs: ns(dot.DAI_DIEN_TVGS),
    cht: dm.nhanSu.find(n => String(n.VAI_TRO).toUpperCase() === 'CHT') || { HO_TEN: '', CHUC_VU: 'Chỉ huy trưởng' },
    so: {
      YCNT: dot.MA_DOT + '/YCNT',
      KT: dot.MA_DOT + '/KT-' + dot.MA_LCV,
      NTCV: dot.MA_DOT + '/NTCV'
    }
  };
}

/* ---------------- Tiện ích định dạng ---------------- */
function esc_(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
function ngayChu_(s) { // 2026-12-15 -> ngày 15 tháng 12 năm 2026
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
  return m ? 'ngày ' + m[3] + ' tháng ' + m[2] + ' năm ' + m[1] : '..... tháng ..... năm .....';
}
function ngayNgan_(s) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; }
function gioChu_(g) { const m = /^(\d{1,2})h(\d{2})$/.exec(String(g || '')); return m ? m[1].padStart(2, '0') + ' giờ ' + m[2] : '..... giờ .....'; }
function v_(s, mac) { return s ? esc_(s) : (mac || '....................'); }

function quocHieu_(mau) {
  return '<div class="mau">' + esc_(mau) + '</div>' +
    '<div class="qh"><b>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</b><br><b><u>Độc lập - Tự do - Hạnh phúc</u></b></div>';
}
function thongTinChung_(c, coGoiThau) {
  return '<table class="tt">' +
    '<tr><td class="nhan">Dự án:</td><td>' + v_(c.ch.TEN_DU_AN) + '</td></tr>' +
    (coGoiThau ? '<tr><td class="nhan">Gói thầu:</td><td>' + v_(c.ch.GOI_THAU) + '</td></tr>' : '') +
    '<tr><td class="nhan">Hạng mục:</td><td>' + v_(c.hm.TEN_HM) + '</td></tr>' +
    '<tr><td class="nhan">Địa điểm:</td><td>' + v_(c.ch.DIA_DIEM) + '</td></tr>' +
    '<tr><td class="nhan">Chủ đầu tư:</td><td>' + v_(c.ch.TEN_CDT) + '</td></tr>' +
    '<tr><td class="nhan">Tư vấn giám sát:</td><td>' + v_(c.ch.TEN_TVGS) + '</td></tr>' +
    '<tr><td class="nhan">Nhà thầu thi công:</td><td>' + v_(c.ch.TEN_NHA_THAU) + '</td></tr></table>';
}
function doiTuong_(c) { return esc_(c.lcv.TEN_LCV || c.dot.MA_LCV) + ' – Vị trí: ' + esc_(c.dot.VI_TRI); }

function chuKy_(trai, phai) { // trai/phai = {tieuDe, chucDanh, ten}
  const o = x => '<td><b>' + esc_(x.tieuDe) + '</b><br><i>' + esc_(x.chucDanh || '') + '</i><div class="kho-ky"></div><b>' + esc_(x.ten || '') + '</b></td>';
  return '<table class="ky"><tr>' + o(trai) + o(phai) + '</tr></table>';
}

/* ---------------- Mẫu 010: Phiếu yêu cầu nghiệm thu ---------------- */
function htmlYCNT_(c) {
  const d = c.dot;
  return quocHieu_('Mẫu số 010') +
    '<h1>PHIẾU YÊU CẦU NGHIỆM THU</h1><div class="so">Số: ' + esc_(c.so.YCNT) + '</div>' +
    thongTinChung_(c, true) +
    '<p><b>1. Nội dung yêu cầu nghiệm thu:</b></p>' +
    '<p>+ Nhà thầu thi công đã hoàn thành và tự kiểm tra (KCS) ' + ngayChu_(d.NGAY_KCS) + ' công tác sau:</p>' +
    '<p class="thut"><b>' + doiTuong_(c) + '</b></p>' +
    '<p>+ Đề nghị Tư vấn giám sát đến hiện trường kiểm tra, nghiệm thu công việc trên để nhà thầu triển khai công việc tiếp theo.</p>' +
    '<p><b>2. Thời gian nghiệm thu:</b> ' + gioChu_(d.GIO_BAT_DAU) + ', ' + ngayChu_(d.NGAY_NGHIEM_THU) + '</p>' +
    '<p>Địa điểm: Tại công trường.</p><p><i>Trân trọng!</i></p>' +
    '<p><b>3. Nơi nhận:</b><br>- Tư vấn giám sát;<br>- Lưu văn phòng nhà thầu.</p>' +
    chuKy_({ tieuDe: 'NHÀ THẦU THI CÔNG', chucDanh: 'Chỉ huy trưởng', ten: c.cht.HO_TEN },
      { tieuDe: 'TƯ VẤN GIÁM SÁT', chucDanh: 'Đã nhận – ý kiến giải quyết', ten: c.tvgs.HO_TEN });
}

/* ---------------- Mẫu 016/017/018: Biên bản kiểm tra ---------------- */
function htmlKT_(c) {
  const d = c.dot;
  const dau = { DAT: '√', KHONG_DAT: 'X', NA: '' };
  const dong = c.muc.map((m, i) => {
    const x = c.kq[m.MA_MKT] || {};
    return '<tr><td class="g">' + (i + 1) + '</td><td>' + esc_(m.NOI_DUNG) + '</td>' +
      '<td class="g">' + (x.kq === 'DAT' ? dau.DAT : '') + '</td>' +
      '<td class="g">' + (x.kq === 'KHONG_DAT' ? dau.KHONG_DAT : '') + '</td>' +
      '<td>' + (x.kq === 'NA' ? 'NA ' : '') + esc_(x.gc || '') + '</td></tr>';
  }).join('');
  return '<div class="mau">' + esc_(MAU_KT[d.MA_LCV] || 'Biên bản kiểm tra') + '</div>' +
    '<table class="dauKT"><tr><td style="width:22%">' + v_(c.ch.TEN_NHA_THAU, 'Nhà thầu') + '</td>' +
    '<td class="g"><b>BIÊN BẢN KIỂM TRA<br>' + esc_(String(c.lcv.TEN_LCV || '').toUpperCase()) + '</b></td>' +
    '<td style="width:22%">Số BB:<br>' + esc_(c.so.KT) + '</td></tr></table>' +
    thongTinChung_(c, true) +
    '<table class="tt"><tr><td class="nhan">Đối tượng kiểm tra:</td><td>' + doiTuong_(c) + '</td></tr>' +
    '<tr><td class="nhan">Bản vẽ tham chiếu:</td><td>Bản vẽ thiết kế, biện pháp thi công được phê duyệt</td></tr>' +
    '<tr><td class="nhan">Ngày:</td><td>' + ngayNgan_(d.NGAY_NGHIEM_THU) + '</td></tr></table>' +
    '<p><b>A. Nội dung kiểm tra:</b></p>' +
    '<table class="luoi"><tr><th style="width:7%">STT</th><th>Diễn giải công việc</th><th style="width:9%">Đạt</th><th style="width:11%">Không đạt</th><th style="width:22%">Ghi chú</th></tr>' + dong + '</table>' +
    '<p class="nho">+ Kết quả: đạt đánh dấu √, không đạt đánh dấu X, không áp dụng ghi NA.</p>' +
    '<p><b>B. Kết luận:</b> ' + (d.KET_LUAN === 'Đạt' ? 'Đạt yêu cầu.' : 'Không đạt yêu cầu.') + '</p>' +
    chuKy_({ tieuDe: 'NHÀ THẦU THI CÔNG', chucDanh: c.kcs.CHUC_VU, ten: c.kcs.HO_TEN },
      { tieuDe: 'TƯ VẤN GIÁM SÁT', chucDanh: c.tvgs.CHUC_VU, ten: c.tvgs.HO_TEN });
}

/* ---------------- Mẫu 011: Biên bản nghiệm thu công việc xây dựng ---------------- */
function htmlNTCV_(c) {
  const d = c.dot;
  const tc = String(c.lcv.TIEU_CHUAN || '').split(/[;\n]+/).map(s => s.trim()).filter(String);
  const khongDat = c.muc.filter(m => (c.kq[m.MA_MKT] || {}).kq === 'KHONG_DAT');
  const yeuCau = khongDat.length
    ? khongDat.map(m => '<br>&nbsp;&nbsp;+ ' + esc_(m.NOI_DUNG) + ((c.kq[m.MA_MKT] || {}).gc ? ': ' + esc_(c.kq[m.MA_MKT].gc) : '')).join('')
    : ' Không.';
  const dat = d.KET_LUAN === 'Đạt';
  return quocHieu_('Mẫu số 011') +
    '<h1>BIÊN BẢN NGHIỆM THU CÔNG VIỆC XÂY DỰNG</h1><div class="so">Số: ' + esc_(c.so.NTCV) + '</div>' +
    thongTinChung_(c, true) +
    '<p><b>1. Đối tượng nghiệm thu:</b> ' + doiTuong_(c) + '</p>' +
    '<p><b>2. Thành phần trực tiếp nghiệm thu:</b></p>' +
    '<p class="thut">a. Đại diện Tư vấn giám sát: ' + v_(c.ch.TEN_TVGS) + '<br>' +
    '- Ông/Bà: <b>' + v_(c.tvgs.HO_TEN) + '</b> &nbsp; Chức vụ: ' + v_(c.tvgs.CHUC_VU) + '</p>' +
    '<p class="thut">b. Đại diện Nhà thầu thi công: ' + v_(c.ch.TEN_NHA_THAU) + '<br>' +
    '- Ông/Bà: <b>' + v_(c.cht.HO_TEN) + '</b> &nbsp; Chức vụ: ' + v_(c.cht.CHUC_VU, 'Chỉ huy trưởng') + '<br>' +
    (c.kcs.MA_NS !== c.cht.MA_NS ? '- Ông/Bà: <b>' + v_(c.kcs.HO_TEN) + '</b> &nbsp; Chức vụ: ' + v_(c.kcs.CHUC_VU) : '') + '</p>' +
    '<p><b>3. Thời gian tiến hành nghiệm thu:</b><br>' +
    'Bắt đầu: ' + gioChu_(d.GIO_BAT_DAU) + ', ' + ngayChu_(d.NGAY_NGHIEM_THU) + '<br>' +
    'Kết thúc: ' + gioChu_(d.GIO_KET_THUC) + ', ' + ngayChu_(d.NGAY_NGHIEM_THU) + '<br>Địa điểm: Hiện trường thi công.</p>' +
    '<p><b>4. Đánh giá chất lượng công việc xây dựng:</b></p>' +
    '<p class="thut">a. Tài liệu làm căn cứ nghiệm thu:<br>- Hồ sơ thiết kế bản vẽ thi công đã được phê duyệt.<br>' +
    '- Tiêu chuẩn kỹ thuật áp dụng:' + (tc.length ? tc.map(t => '<br>&nbsp;&nbsp;+ ' + esc_(t)).join('') : ' ....................') +
    '<br>- Nhật ký thi công.<br>- Biên bản kiểm tra số ' + esc_(c.so.KT) + ' và phiếu yêu cầu nghiệm thu số ' + esc_(c.so.YCNT) + '.' +
    '<br>- Kết quả thí nghiệm vật liệu và các tài liệu khác (nếu có).</p>' +
    '<p class="thut">b. Đánh giá chất lượng công việc xây dựng:<br>' +
    '- Chất lượng công việc xây dựng: ' + (dat ? 'đạt yêu cầu thiết kế và tiêu chuẩn áp dụng.' : 'chưa đạt yêu cầu.') + '<br>' +
    '- Yêu cầu sửa chữa, hoàn thiện (nếu có):' + yeuCau + '</p>' +
    '<p><b>5. Kết luận:</b> ' + (dat ? 'Đồng ý nghiệm thu, cho phép chuyển giai đoạn thi công tiếp theo.' : 'Không đồng ý nghiệm thu. Nhà thầu sửa chữa các tồn tại nêu trên và mời nghiệm thu lại.') + '</p>' +
    '<p class="phai"><i>' + esc_(c.ch.NOI_KY || '') + ', ' + ngayChu_(d.NGAY_NGHIEM_THU) + '</i></p>' +
    chuKy_({ tieuDe: 'NHÀ THẦU THI CÔNG', chucDanh: 'Chỉ huy trưởng', ten: c.cht.HO_TEN },
      { tieuDe: 'TƯ VẤN GIÁM SÁT', chucDanh: c.tvgs.CHUC_VU, ten: c.tvgs.HO_TEN });
}

const CSS_IN = [
  '@page{size:A4;margin:18mm 15mm 18mm 25mm}',
  'body{font-family:"Times New Roman",serif;font-size:13pt;line-height:1.35;color:#000}',
  'h1{font-size:15pt;text-align:center;margin:14px 0 2px}',
  '.so{text-align:center;margin-bottom:10px}',
  '.mau{text-align:right;font-style:italic;font-size:11pt}',
  '.qh{text-align:center;margin-bottom:6px}',
  'p{margin:5px 0}.thut{margin-left:18px}.phai{text-align:right}.nho{font-size:11pt;font-style:italic}',
  'table{border-collapse:collapse;width:100%}',
  'table.tt td{padding:1px 4px;vertical-align:top}table.tt td.nhan{width:26%;font-weight:bold}',
  'table.luoi th,table.luoi td,table.dauKT td{border:1px solid #000;padding:4px 5px;vertical-align:top}',
  'table.luoi th{background:#eee}.g{text-align:center}',
  'table.ky{margin-top:18px;page-break-inside:avoid}table.ky td{width:50%;text-align:center;vertical-align:top}',
  '.kho-ky{height:80px}',
  '.ngat{page-break-after:always}'
].join('');
