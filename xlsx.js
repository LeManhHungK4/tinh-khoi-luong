// Tạo file Excel (.xlsx) thật mà không cần thư viện ngoài.
// File .xlsx thực chất là một file nén ZIP chứa vài file XML.
// Hàm taoXlsx(hang) nhận vào một danh sách các hàng, mỗi hàng là danh sách ô
// (ô là số hoặc chữ), và trả về nội dung file .xlsx.
// Tham số tieuDe: số hàng đầu cần in đậm (ví dụ 1 = chỉ hàng đầu), hangDam: danh sách chỉ số hàng khác cũng in đậm.

function taoXlsx(hang, hangDam, doRong) {
  hangDam = hangDam || [0];
  const enc = new TextEncoder();

  function thoat(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function tenCot(i) {
    let ten = "";
    i = i + 1;
    while (i > 0) {
      const du = (i - 1) % 26;
      ten = String.fromCharCode(65 + du) + ten;
      i = Math.floor((i - 1) / 26);
    }
    return ten;
  }

  // ---- Nội dung bảng tính ----
  let duLieu = "";
  for (let r = 0; r < hang.length; r++) {
    const kieu = hangDam.indexOf(r) >= 0 ? ' s="1"' : "";
    let cacO = "";
    for (let c = 0; c < hang[r].length; c++) {
      const v = hang[r][c];
      const diaChi = tenCot(c) + (r + 1);
      if (v === null || v === "") continue;
      if (typeof v === "number") {
        cacO += '<c r="' + diaChi + '"' + kieu + "><v>" + v + "</v></c>";
      } else {
        cacO += '<c r="' + diaChi + '"' + kieu + ' t="inlineStr"><is><t>' + thoat(v) + "</t></is></c>";
      }
    }
    duLieu += '<row r="' + (r + 1) + '">' + cacO + "</row>";
  }

  // Độ rộng cột: mặc định cho bảng 7 cột của tool bê tông, hoặc tùy chỉnh qua tham số doRong
  let cotRong = "";
  if (doRong && doRong.length > 0) {
    for (let i = 0; i < doRong.length; i++) {
      cotRong += '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + doRong[i] + '" customWidth="1"/>';
    }
  } else {
    cotRong =
      '<col min="1" max="1" width="6" customWidth="1"/><col min="2" max="2" width="22" customWidth="1"/>' +
      '<col min="3" max="6" width="12" customWidth="1"/><col min="7" max="7" width="20" customWidth="1"/>';
  }

  const sheet =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    "<cols>" + cotRong + "</cols>" +
    "<sheetData>" + duLieu + "</sheetData></worksheet>";

  const cacFile = [
    ["[Content_Types].xml",
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      "</Types>"],
    ["_rels/.rels",
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
      "</Relationships>"],
    ["xl/workbook.xml",
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<sheets><sheet name="Khoi luong" sheetId="1" r:id="rId1"/></sheets></workbook>'],
    ["xl/_rels/workbook.xml.rels",
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      "</Relationships>"],
    ["xl/styles.xml",
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
      '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
      '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
      '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>' +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
      "</styleSheet>"],
    ["xl/worksheets/sheet1.xml", sheet],
  ];

  // ---- Đóng gói ZIP (không nén) ----
  const bangCrc = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    bangCrc[n] = c >>> 0;
  }
  function crc32(byte) {
    let c = 0xffffffff;
    for (let i = 0; i < byte.length; i++) c = bangCrc[(c ^ byte[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  const phanDau = [];
  const phanTruc = [];
  let viTri = 0;
  for (const [ten, noiDung] of cacFile) {
    const tenByte = enc.encode(ten);
    const data = enc.encode(noiDung);
    const crc = crc32(data);

    const dau = new DataView(new ArrayBuffer(30));
    dau.setUint32(0, 0x04034b50, true);
    dau.setUint16(4, 20, true);
    dau.setUint16(6, 0x0800, true);
    dau.setUint16(8, 0, true);
    dau.setUint16(10, 0, true);
    dau.setUint16(12, 0x21, true);
    dau.setUint32(14, crc, true);
    dau.setUint32(18, data.length, true);
    dau.setUint32(22, data.length, true);
    dau.setUint16(26, tenByte.length, true);
    dau.setUint16(28, 0, true);
    phanDau.push(new Uint8Array(dau.buffer), tenByte, data);

    const truc = new DataView(new ArrayBuffer(46));
    truc.setUint32(0, 0x02014b50, true);
    truc.setUint16(4, 20, true);
    truc.setUint16(6, 20, true);
    truc.setUint16(8, 0x0800, true);
    truc.setUint16(10, 0, true);
    truc.setUint16(12, 0, true);
    truc.setUint16(14, 0x21, true);
    truc.setUint32(16, crc, true);
    truc.setUint32(20, data.length, true);
    truc.setUint32(24, data.length, true);
    truc.setUint16(28, tenByte.length, true);
    truc.setUint32(42, viTri, true);
    phanTruc.push(new Uint8Array(truc.buffer), tenByte);

    viTri += 30 + tenByte.length + data.length;
  }

  let kichThuocTruc = 0;
  for (const p of phanTruc) kichThuocTruc += p.length;

  const cuoi = new DataView(new ArrayBuffer(22));
  cuoi.setUint32(0, 0x06054b50, true);
  cuoi.setUint16(8, cacFile.length, true);
  cuoi.setUint16(10, cacFile.length, true);
  cuoi.setUint32(12, kichThuocTruc, true);
  cuoi.setUint32(16, viTri, true);

  const tatCa = phanDau.concat(phanTruc, [new Uint8Array(cuoi.buffer)]);
  let tongDai = 0;
  for (const p of tatCa) tongDai += p.length;
  const ketQua = new Uint8Array(tongDai);
  let vt = 0;
  for (const p of tatCa) {
    ketQua.set(p, vt);
    vt += p.length;
  }
  return ketQua;
}

// Cho phép chạy thử bằng Node (không ảnh hưởng khi chạy trong trình duyệt)
if (typeof module !== "undefined") module.exports = { taoXlsx };
