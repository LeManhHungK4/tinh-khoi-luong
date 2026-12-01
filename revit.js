// ===== Phần 1: các hàm xử lý dữ liệu (không đụng tới giao diện) =====

const THU_TU_NHOM = ["Dầm", "Cột", "Sàn", "Tường"];
const THU_TU_TANG = ["Cốt sân", "Tầng 1", "Tầng 2", "Mái"];

// Thể tích "tính tay" để đối chiếu với số Revit. Trả về null nếu không tính được.
function thetichTinhTay(c) {
  if (c.nhom === "Dầm") {
    // tên loại có dạng "... 300x850": rộng x cao (mm)
    const m = c.loai.match(/(\d+)\s*[xX×]\s*(\d+)/);
    if (m) return (Number(m[1]) / 1000) * (Number(m[2]) / 1000) * c.dai_m;
  }
  if (c.nhom === "Cột" && c.b_m && c.h_m && c.cao_m) {
    // cột: rộng x cao tiết diện x chiều cao từ chân cột đến đỉnh cột
    return c.b_m * c.h_m * c.cao_m;
  }
  if (c.nhom === "Sàn") {
    // tên loại kết thúc bằng chiều dày (mm), ví dụ "Sàn BTCT 120"
    const m = c.loai.match(/(\d+)\s*$/);
    if (m) return c.dientich_m2 * (Number(m[1]) / 1000);
  }
  return null;
}

// Tên tầng để hiển thị: cột chạy qua nhiều tầng thì ghi "Tầng 1 → Mái"
function tenTang(c) {
  if (c.tang_cuoi && c.tang_dau && c.tang_cuoi !== c.tang_dau) return c.tang_dau + " → " + c.tang_cuoi;
  return c.tang;
}

// Lọc danh sách cấu kiện theo bộ lọc
function locCauKien(ds, bo) {
  return ds.filter(function (c) {
    if (bo.nhom !== "all" && c.nhom !== bo.nhom) return false;
    if (bo.tang !== "all" && c.tang !== bo.tang) return false;
    if (bo.chiKetCau && bo.tuKhoa.length > 0) {
      const ten = c.loai.toLowerCase();
      const coKhoa = bo.tuKhoa.some(function (k) { return ten.indexOf(k) >= 0; });
      if (!coKhoa) return false;
    }
    return true;
  });
}

function viTri(mang, giaTri) {
  const i = mang.indexOf(giaTri);
  return i < 0 ? 99 : i;
}

// Gom các cấu kiện cùng (nhóm, loại, tầng) thành một dòng
function gomNhom(ds) {
  const map = new Map();
  for (const c of ds) {
    const khoa = c.nhom + "|" + c.loai + "|" + tenTang(c);
    let g = map.get(khoa);
    if (!g) {
      g = { nhom: c.nhom, loai: c.loai, tang: c.tang, tangHienThi: tenTang(c), sl: 0, dai: 0, dientich: 0, thetich: 0, tinhTay: 0, coTinhTay: true };
      map.set(khoa, g);
    }
    g.sl += 1;
    g.dai += c.dai_m;
    g.dientich += c.dientich_m2;
    g.thetich += c.thetich_m3;
    const tt = thetichTinhTay(c);
    if (tt === null) g.coTinhTay = false;
    else g.tinhTay += tt;
  }
  const kq = Array.from(map.values());
  kq.sort(function (a, b) {
    return (
      viTri(THU_TU_NHOM, a.nhom) - viTri(THU_TU_NHOM, b.nhom) ||
      a.loai.localeCompare(b.loai) ||
      viTri(THU_TU_TANG, a.tang) - viTri(THU_TU_TANG, b.tang)
    );
  });
  return kq;
}

// Phần trăm lệch giữa số Revit và số tính tay (null nếu không so được)
function lechPhanTram(g) {
  if (!g.coTinhTay || g.tinhTay === 0) return null;
  return (g.thetich / g.tinhTay - 1) * 100;
}

// Tổng thể tích theo nhóm
function tongTheoNhom(dong) {
  const kq = {};
  for (const g of dong) kq[g.nhom] = (kq[g.nhom] || 0) + g.thetich;
  return kq;
}

// ===== Phần 2: giao diện =====

let duLieu = { cau_kien: [] };

function dinhDang(x, soLe) {
  return x.toLocaleString("vi-VN", { minimumFractionDigits: soLe, maximumFractionDigits: soLe });
}

function layBoLoc() {
  const tuKhoa = document.getElementById("tuKhoa").value
    .split(",")
    .map(function (s) { return s.trim().toLowerCase(); })
    .filter(function (s) { return s !== ""; });
  return {
    nhom: document.getElementById("chonNhom").value,
    tang: document.getElementById("chonTang").value,
    chiKetCau: document.getElementById("chiKetCau").checked,
    tuKhoa: tuKhoa,
  };
}

function taoO(text, lop) {
  const o = document.createElement("td");
  o.textContent = text;
  if (lop) o.className = lop;
  return o;
}

let dongHienTai = [];

function ve() {
  const ds = locCauKien(duLieu.cau_kien, layBoLoc());
  const dong = gomNhom(ds);
  dongHienTai = dong;

  // tổng chung
  let tongSL = 0, tongDT = 0, tongTT = 0;
  for (const g of dong) { tongSL += g.sl; tongDT += g.dientich; tongTT += g.thetich; }

  // các thẻ tổng
  const the = document.getElementById("theTong");
  the.innerHTML = "";
  const cacThe = [
    [String(tongSL), "Số cấu kiện"],
    [dinhDang(tongTT, 2) + " m³", "Tổng thể tích (Revit)"],
  ];
  for (const t of cacThe) {
    const div = document.createElement("div");
    div.className = "the";
    const so = document.createElement("div");
    so.className = "so";
    so.textContent = t[0];
    const nhan = document.createElement("div");
    nhan.className = "nhan";
    nhan.textContent = t[1];
    div.appendChild(so);
    div.appendChild(nhan);
    the.appendChild(div);
  }

  // biểu đồ cột theo nhóm
  const bd = document.getElementById("bieuDo");
  bd.innerHTML = "";
  const tong = tongTheoNhom(dong);
  let lonNhat = 0;
  for (const k in tong) if (tong[k] > lonNhat) lonNhat = tong[k];
  for (const nhom of THU_TU_NHOM) {
    if (tong[nhom] === undefined) continue;
    const hang = document.createElement("div");
    hang.className = "cot";
    const ten = document.createElement("span");
    ten.className = "ten";
    ten.textContent = nhom;
    const thanh = document.createElement("div");
    thanh.className = "thanh";
    thanh.style.width = (lonNhat > 0 ? (tong[nhom] / lonNhat) * 70 : 0) + "%";
    const gt = document.createElement("span");
    gt.className = "gia-tri";
    gt.textContent = dinhDang(tong[nhom], 2);
    hang.appendChild(ten);
    hang.appendChild(thanh);
    hang.appendChild(gt);
    bd.appendChild(hang);
  }
  if (dong.length === 0) bd.textContent = "Không có cấu kiện nào khớp bộ lọc.";

  // bảng
  const tb = document.getElementById("thanBang");
  tb.innerHTML = "";
  for (const g of dong) {
    const tr = document.createElement("tr");
    const lech = lechPhanTram(g);
    if (lech !== null && Math.abs(lech) > 10) tr.className = "canh-bao";
    tr.appendChild(taoO(g.nhom, "chu"));
    tr.appendChild(taoO(g.loai, "chu"));
    tr.appendChild(taoO(g.tangHienThi, "chu"));
    tr.appendChild(taoO(String(g.sl)));
    tr.appendChild(taoO(g.dai > 0 ? dinhDang(g.dai, 2) : "–"));
    tr.appendChild(taoO(dinhDang(g.dientich, 2)));
    tr.appendChild(taoO(dinhDang(g.thetich, 2)));
    tr.appendChild(taoO(g.coTinhTay ? dinhDang(g.tinhTay, 2) : "–"));
    const lechLam = lech === null ? null : Math.round(lech * 10) / 10 + 0; // "+ 0" để -0 thành 0
    tr.appendChild(taoO(lechLam === null ? "–" : (lechLam > 0 ? "+" : "") + dinhDang(lechLam, 1)));
    tb.appendChild(tr);
  }
  if (dong.length > 0) {
    const tr = document.createElement("tr");
    tr.className = "tong";
    tr.appendChild(taoO("Tổng", "chu"));
    tr.appendChild(taoO("", "chu"));
    tr.appendChild(taoO("", "chu"));
    tr.appendChild(taoO(String(tongSL)));
    tr.appendChild(taoO(""));
    tr.appendChild(taoO(dinhDang(tongDT, 2)));
    tr.appendChild(taoO(dinhDang(tongTT, 2)));
    tr.appendChild(taoO(""));
    tr.appendChild(taoO(""));
    tb.appendChild(tr);
  }
}

// Điền danh sách chọn Nhóm và Tầng theo dữ liệu hiện có
function napBoLoc() {
  const nhoms = [];
  const tangs = [];
  for (const c of duLieu.cau_kien) {
    if (nhoms.indexOf(c.nhom) < 0) nhoms.push(c.nhom);
    if (tangs.indexOf(c.tang) < 0) tangs.push(c.tang);
  }
  nhoms.sort(function (a, b) { return viTri(THU_TU_NHOM, a) - viTri(THU_TU_NHOM, b); });
  tangs.sort(function (a, b) { return viTri(THU_TU_TANG, a) - viTri(THU_TU_TANG, b); });

  const dien = function (id, ds, nhanTatCa) {
    const sel = document.getElementById(id);
    sel.innerHTML = "";
    const tatCa = document.createElement("option");
    tatCa.value = "all";
    tatCa.textContent = nhanTatCa;
    sel.appendChild(tatCa);
    for (const x of ds) {
      const op = document.createElement("option");
      op.value = x;
      op.textContent = x;
      sel.appendChild(op);
    }
  };
  dien("chonNhom", nhoms, "Tất cả nhóm");
  dien("chonTang", tangs, "Tất cả tầng");

  const nguon = document.getElementById("nguon");
  nguon.textContent =
    "Nguồn: " + (duLieu.nguon || "không rõ") +
    " · xuất lúc " + (duLieu.thoi_diem || "không rõ") +
    " · " + duLieu.cau_kien.length + " cấu kiện";
}

function xuatExcel() {
  const thongbao = document.getElementById("thongbao");
  if (dongHienTai.length === 0) {
    thongbao.textContent = "Không có dữ liệu để xuất.";
    return;
  }
  thongbao.textContent = "";
  const lam = function (x) { return Math.round(x * 100) / 100; };

  const bang = [["STT", "Nhóm", "Loại cấu kiện", "Tầng", "SL", "Tổng dài (m)", "Diện tích (m2)", "V Revit (m3)", "V tính tay (m3)", "Lệch (%)"]];
  let tongSL = 0, tongDT = 0, tongTT = 0;
  dongHienTai.forEach(function (g, i) {
    const lech = lechPhanTram(g);
    bang.push([
      i + 1, g.nhom, g.loai, g.tangHienThi, g.sl,
      lam(g.dai), lam(g.dientich), lam(g.thetich),
      g.coTinhTay ? lam(g.tinhTay) : null,
      lech === null ? null : Math.round(lech * 10) / 10 + 0,
    ]);
    tongSL += g.sl; tongDT += g.dientich; tongTT += g.thetich;
  });
  bang.push([null, "Tổng", null, null, tongSL, null, lam(tongDT), lam(tongTT), null, null]);

  const noiDung = taoXlsx(bang, [0, bang.length - 1], [6, 10, 38, 10, 8, 14, 14, 14, 16, 10]);
  const file = new Blob([noiDung], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const duongDan = URL.createObjectURL(file);
  const lienKet = document.createElement("a");
  lienKet.href = duongDan;
  lienKet.download = "khoi-luong-revit.xlsx";
  lienKet.click();
  URL.revokeObjectURL(duongDan);
}

function docFile(sukien) {
  const f = sukien.target.files[0];
  if (!f) return;
  const doc = new FileReader();
  doc.onload = function () {
    const thongbao = document.getElementById("thongbao");
    try {
      const d = JSON.parse(doc.result);
      if (!d || !Array.isArray(d.cau_kien)) throw new Error("sai định dạng");
      duLieu = d;
      thongbao.textContent = "";
      napBoLoc();
      ve();
    } catch (loi) {
      thongbao.textContent = "File không đúng định dạng dữ liệu Revit.";
    }
  };
  doc.readAsText(f, "utf-8");
}

if (typeof document !== "undefined") {
  if (typeof DU_LIEU_REVIT !== "undefined") duLieu = DU_LIEU_REVIT;
  napBoLoc();
  for (const id of ["chonNhom", "chonTang", "chiKetCau"]) document.getElementById(id).addEventListener("change", ve);
  document.getElementById("tuKhoa").addEventListener("input", ve);
  document.getElementById("nutXuat").addEventListener("click", xuatExcel);
  document.getElementById("chonFile").addEventListener("change", docFile);
  ve();
}

if (typeof module !== "undefined") module.exports = { thetichTinhTay, locCauKien, gomNhom, lechPhanTram, tongTheoNhom };
