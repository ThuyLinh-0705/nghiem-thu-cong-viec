/**
 * M3-AI.gs – nhờ Claude đọc lại 1 đợt nghiệm thu và chỉ ra chỗ nghi sai.
 * Máy đã có kiểm tra quy tắc cứng (kiemTraDot). AI chỉ bổ sung những chỗ quy tắc không bắt được:
 *  ghi chú mâu thuẫn với kết quả, vị trí ghi mơ hồ, kết luận chưa hợp lý, thiếu yêu cầu sửa chữa...
 *
 * Cài khoá: Apps Script > Project Settings (bánh răng) > Script properties > Add
 *   Tên: ANTHROPIC_API_KEY   Giá trị: khoá lấy ở console.anthropic.com
 * KHÔNG dán khoá vào mã, không gửi khoá vào nhóm chat.
 */

const AI_MODEL = 'claude-opus-5-5';
const AI_URL = 'https://api.anthropic.com/v1/messages';

const AI_SYSTEM = [
  'Bạn là kỹ sư giám sát chất lượng xây dựng ở Việt Nam, đang soát hồ sơ nghiệm thu công việc xây dựng',
  '(phiếu yêu cầu nghiệm thu, biên bản kiểm tra, biên bản nghiệm thu công việc) trước khi in ra ký.',
  'Bạn nhận dữ liệu 1 đợt nghiệm thu dạng JSON và danh sách lỗi mà máy đã tự kiểm tra bằng quy tắc.',
  'Chỉ nêu những điểm MỚI mà quy tắc chưa nêu, dựa trên dữ liệu được đưa; không bịa thông tin ngoài dữ liệu.',
  'Ví dụ điểm cần soát: ghi chú của một mục mâu thuẫn với kết quả Đạt/Không đạt; mục ghi NA nhưng với loại công việc này',
  'thường phải kiểm tra; vị trí ghi mơ hồ, không truy được trên bản vẽ; tiêu chuẩn áp dụng có vẻ không hợp loại công việc;',
  'thời gian nghiệm thu quá ngắn hoặc bất thường so với khối lượng; yêu cầu sửa chữa chưa cụ thể.',
  'Viết tiếng Việt có dấu, ngắn gọn, mỗi ý một câu, dễ hiểu với cán bộ kỹ thuật công trường.',
  'Nếu không thấy vấn đề gì thì trả danh sách rỗng và nói rõ trong tóm tắt.'
].join(' ');

const AI_SCHEMA = {
  type: 'object',
  properties: {
    tomTat: { type: 'string', description: 'Nhận xét chung 1-2 câu' },
    nhanXet: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          mucDo: { type: 'string', enum: ['LOI', 'CANH_BAO', 'GOI_Y'] },
          truong: { type: 'string', description: 'Tên cột hoặc mã mục kiểm tra liên quan, ví dụ VI_TRI hoặc CT-05' },
          noiDung: { type: 'string' }
        },
        required: ['mucDo', 'truong', 'noiDung'],
        additionalProperties: false
      }
    }
  },
  required: ['tomTat', 'nhanXet'],
  additionalProperties: false
};

/** d = dữ liệu đợt đang nhập trên màn hình (có thể chưa lưu), hoặc {MA_DOT} để soát đợt đã lưu */
function aiSoatLoi(d) {
  const khoa = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY');
  if (!khoa) throw new Error('Chưa cài khoá AI. Vào Project Settings > Script properties, thêm ANTHROPIC_API_KEY.');

  const dot = (d.MA_DOT && !d.MA_LCV) ? timDot_(d.MA_DOT) : d;
  const dm = layDanhMuc();
  const quyTac = kiemTraDot(dot, dm);
  const lcv = dm.loaiCongViec.find(l => l.MA_LCV === dot.MA_LCV) || {};
  const ns = ma => { const n = dm.nhanSu.find(x => x.MA_NS === ma); return n ? { HO_TEN: n.HO_TEN, CHUC_VU: n.CHUC_VU, VAI_TRO: n.VAI_TRO } : null; };
  const kq = Array.isArray(dot.KET_QUA_KIEM_TRA) ? dot.KET_QUA_KIEM_TRA : docKetQua_(dot.KET_QUA_KIEM_TRA);

  // Chỉ gửi những gì cần để soát: không gửi email, số điện thoại
  const goiDi = {
    duAn: dm.cauHinh.TEN_DU_AN || '',
    hangMuc: (dm.hangMuc.find(h => h.MA_HM === dot.MA_HM) || {}).TEN_HM || dot.MA_HM,
    loaiCongViec: { ma: lcv.MA_LCV, ten: lcv.TEN_LCV, tieuChuan: lcv.TIEU_CHUAN },
    viTri: dot.VI_TRI,
    ngayKCS: dot.NGAY_KCS, ngayNghiemThu: dot.NGAY_NGHIEM_THU,
    gioBatDau: dot.GIO_BAT_DAU, gioKetThuc: dot.GIO_KET_THUC,
    nguoiKCS: ns(dot.NGUOI_KCS), daiDienTVGS: ns(dot.DAI_DIEN_TVGS),
    ketLuan: dot.KET_LUAN,
    ghiChuNoiBo: dot.GHI_CHU || '',
    ketQuaTungMuc: dm.mucKiemTra.filter(m => m.MA_LCV === dot.MA_LCV).map(m => {
      const x = kq.find(k => k.ma === m.MA_MKT) || {};
      return { ma: m.MA_MKT, noiDung: m.NOI_DUNG, yeuCau: m.YEU_CAU, ketQua: x.kq || '(chưa đánh giá)', ghiChu: x.gc || '' };
    })
  };

  const body = {
    model: AI_MODEL,
    max_tokens: 4000,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: AI_SCHEMA } },
    fallbacks: 'default',
    system: AI_SYSTEM,
    messages: [{
      role: 'user',
      content: 'Dữ liệu đợt nghiệm thu:\n' + JSON.stringify(goiDi, null, 1) +
        '\n\nMáy đã tự kiểm tra bằng quy tắc và thấy:\n' + JSON.stringify(quyTac, null, 1) +
        '\n\nHãy soát và trả kết quả theo đúng cấu trúc JSON đã quy định.'
    }]
  };

  const res = UrlFetchApp.fetch(AI_URL, {
    method: 'post',
    contentType: 'application/json',
    headers: {
      'x-api-key': khoa,
      'anthropic-version': '2026-10-21',
      'anthropic-beta': 'server-side-fallback-2026-07-01'
    },
    payload: JSON.stringify(body),
    muteHttpExceptions: true
  });

  const ma = res.getResponseCode();
  let json;
  try { json = JSON.parse(res.getContentText()); } catch (e) { throw new Error('AI trả về không đọc được (mã ' + ma + ').'); }
  if (ma !== 200) {
    const tb = (json.error && json.error.message) || res.getContentText().slice(0, 300);
    if (ma === 401) throw new Error('Khoá AI sai hoặc hết hạn.');
    if (ma === 429) throw new Error('AI đang quá tải hoặc hết hạn mức, thử lại sau ít phút.');
    throw new Error('Lỗi gọi AI (' + ma + '): ' + tb);
  }
  if (json.stop_reason === 'refusal') throw new Error('AI từ chối xử lý yêu cầu này.');

  const text = (json.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
  let kqAi;
  try { kqAi = JSON.parse(text); } catch (e) { throw new Error('AI trả lời sai định dạng, bấm lại lần nữa.'); }

  ghiNhatKy_('AI soát lỗi', SHEET.DOT_NGHIEM_THU, dot.MA_DOT || '(chưa lưu)',
    (kqAi.nhanXet || []).length + ' nhận xét. ' + (kqAi.tomTat || ''));
  return kqAi;
}
