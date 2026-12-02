// ===== Phần 1: các hàm xử lý dữ liệu (không đụng tới giao diện) =====

const THU_TU_NHOM = ["Dầm", "Dầm, giằng", "Cột", "Móng", "Sàn", "Tường", "Cửa đi", "Cửa sổ"];
let THU_TU_TANG = ["Móng", "Cốt sân", "Tầng 1", "Tầng 2", "Tầng 3", "Tầng 4", "Tầng 5", "Mái"];

// Đưa dữ liệu về một dạng chung. Hiểu được 2 kiểu file:
//  - kiểu cũ: thetich_m3, dientich_m2, dai_m
//  - kiểu mới: the_tich_m3, dien_tich_m2, chieu_dai_m, vat_lieu[], danh sách tầng có cao độ
// Trường nào đã có thì giữ nguyên, trường nào thiếu thì tự điền; không bao giờ để ra NaN.
function chuanHoa(d) {
  const so = function (x) { const n = Number(x); return isFinite(n) ? n : 0; };

  // thứ tự tầng và chiều cao từng tầng (nếu file có cao độ)
  const chieuCaoTang = {};
  if (Array.isArray(d.tang) && d.tang.length > 0 && typeof d.tang[0] === "object") {
    const ds = d.tang.slice().sort(function (a, b) { return a.cao_do_m - b.cao_do_m; });
    THU_TU_TANG = ds.map(function (t) { return t.ten; });
    for (let i = 0; i < ds.length; i++) {
      // chiều cao tầng = cao độ tầng trên - cao độ tầng này (tầng trên cùng: không có)
      if (i + 1 < ds.length) chieuCaoTang[ds[i].ten] = ds[i + 1].cao_do_m - ds[i].cao_do_m;
    }
  }

  const kq = (d.cau_kien || []).map(function (c) {
    const x = Object.assign({}, c);
    x.loai = String(c.loai || "");
    x.nhom = String(c.nhom || "Khác");
    x.tang = String(c.tang || "");
    x.thetich_m3 = so(c.thetich_m3 !== undefined ? c.thetich_m3 : c.the_tich_m3);
    x.dientich_m2 = so(c.dientich_m2 !== undefined ? c.dientich_m2 : c.dien_tich_m2);
    x.dai_m = so(c.dai_m !== undefined ? c.dai_m : c.chieu_dai_m);
    x.vl = Array.isArray(c.vat_lieu) ? c.vat_lieu.map(function (v) { return v.vat_lieu; }).join(" ") : "";
    // cột: tiết diện đọc từ tên loại "C500x500"; chiều cao lấy từ file, nếu thiếu thì lấy chiều cao tầng
    if (x.nhom === "Cột") {
      const m = x.loai.match(/(\d+)\s*[xX×]\s*(\d+)/);
      if (m && !x.b_m) {
        x.b_m = Number(m[1]) / 1000;
        x.h_m = Number(m[2]) / 1000;
      }
      if (!x.cao_m && chieuCaoTang[x.tang]) x.cao_m = chieuCaoTang[x.tang];
    }
    return x;
  });
  return Object.assign({}, d, {
    nguon: d.nguon || d.phan_mem || "Revit",
    thoi_diem: d.thoi_diem || d.xuat_luc,
    cau_kien: kq,
  });
}

// Thể tích "tính tay" để đối chiếu với số Revit. Trả về null nếu không tính được.
function thetichTinhTay(c) {
  if (c.nhom.indexOf("Dầm") === 0) {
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

// Diện tích ván khuôn (m²) theo công thức, từ kích thước cấu kiện. Trả về null nếu không tính.
//  - Dầm:  2 thành + đáy = L × (b + 2h'), h' = phần dầm lộ dưới sàn = V Revit / (b × L)
//          giằng móng (tên có "GM" hoặc "giằng"): chỉ 2 thành, đáy nằm trên bê tông lót
//  - Cột:  4 mặt = 2 × (b + h) × chiều cao cột
//  - Sàn:  ván đáy = diện tích sàn; nền đổ trên đất (tên có "Nền") không cần ván đáy
//  - Móng: 4 mặt bên = 2 × (a + b) × cao, đọc từ tên "M1 2400x2400x600"
function vanKhuon(c) {
  const ten = c.loai.toLowerCase();
  if (c.nhom.indexOf("Dầm") === 0) {
    const m = c.loai.match(/(\d+)\s*[xX×]\s*(\d+)/);
    if (!m || !c.dai_m) return null;
    const b = Number(m[1]) / 1000;
    const hLo = c.thetich_m3 / (b * c.dai_m); // chiều cao phần dầm lộ ra (đã trừ phần nằm trong sàn)
    if (/(^|[^a-z])gm|giằng/.test(ten)) return 2 * hLo * c.dai_m;
    return c.dai_m * (b + 2 * hLo);
  }
  if (c.nhom === "Cột") {
    let b = c.b_m, h = c.h_m;
    if (!b || !h) {
      const m = c.loai.match(/(\d+)\s*[xX×]\s*(\d+)/);
      if (!m) return null;
      b = Number(m[1]) / 1000; h = Number(m[2]) / 1000;
    }
    const cao = c.cao_m || c.dai_m;
    if (!cao) return null;
    return 2 * (b + h) * cao;
  }
  if (c.nhom === "Sàn") {
    if (ten.indexOf("nền") >= 0) return 0;
    return c.dientich_m2;
  }
  if (c.nhom === "Móng") {
    const m = c.loai.match(/(\d+)\s*[xX×]\s*(\d+)\s*[xX×]\s*(\d+)/);
    if (!m) return null;
    return 2 * (Number(m[1]) + Number(m[2])) / 1000 * (Number(m[3]) / 1000);
  }
  return null;
}

// Tên tầng để hiển thị: cột chạy qua nhiều tầng thì ghi "Tầng 1 → Mái"
function tenTang(c) {
  // chỉ ghi mũi tên khi cột vượt quá 1 tầng (đỉnh không phải tầng ngay trên chân)
  if (c.tang_cuoi && c.tang_dau && viTri(THU_TU_TANG, c.tang_cuoi) - viTri(THU_TU_TANG, c.tang_dau) > 1)
    return c.tang_dau + " → " + c.tang_cuoi;
  return c.tang;
}

// Lọc danh sách cấu kiện theo bộ lọc
function locCauKien(ds, bo) {
  return ds.filter(function (c) {
    if (bo.nhom !== "all" && c.nhom !== bo.nhom) return false;
    if (bo.tang !== "all" && c.tang !== bo.tang) return false;
    if (bo.chiKetCau && bo.tuKhoa.length > 0) {
      const ten = (c.loai + " " + (c.vl || "")).toLowerCase();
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
      g = { nhom: c.nhom, loai: c.loai, tang: c.tang, tangHienThi: tenTang(c), sl: 0, dai: 0, dientich: 0, thetich: 0, tinhTay: 0, coTinhTay: true, vanKhuon: 0, coVanKhuon: true };
      map.set(khoa, g);
    }
    g.sl += 1;
    g.dai += c.dai_m;
    g.dientich += c.dientich_m2;
    g.thetich += c.thetich_m3;
    const tt = thetichTinhTay(c);
    if (tt === null) g.coTinhTay = false;
    else g.tinhTay += tt;
    const vk = vanKhuon(c);
    if (vk === null) g.coVanKhuon = false;
    else g.vanKhuon += vk;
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
  let tongSL = 0, tongDT = 0, tongTT = 0, tongVK = 0;
  for (const g of dong) { tongSL += g.sl; tongDT += g.dientich; tongTT += g.thetich; if (g.coVanKhuon) tongVK += g.vanKhuon; }

  // các thẻ tổng
  const the = document.getElementById("theTong");
  the.innerHTML = "";
  const cacThe = [
    [String(tongSL), "Số cấu kiện"],
    [dinhDang(tongTT, 2) + " m³", "Tổng thể tích bê tông (Revit)"],
    [dinhDang(tongVK, 2) + " m²", "Tổng diện tích ván khuôn"],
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
  const cacNhom = Object.keys(tong).sort(function (a, b) { return viTri(THU_TU_NHOM, a) - viTri(THU_TU_NHOM, b); });
  for (const nhom of cacNhom) {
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
    tr.appendChild(taoO(g.coVanKhuon ? dinhDang(g.vanKhuon, 2) : "–"));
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
    tr.appendChild(taoO(dinhDang(tongVK, 2)));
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

  const bang = [["STT", "Nhóm", "Loại cấu kiện", "Tầng", "SL", "Tổng dài (m)", "Diện tích (m2)", "V Revit (m3)", "V tính tay (m3)", "Lệch (%)", "Ván khuôn (m2)"]];
  let tongSL = 0, tongDT = 0, tongTT = 0, tongVK = 0;
  dongHienTai.forEach(function (g, i) {
    const lech = lechPhanTram(g);
    bang.push([
      i + 1, g.nhom, g.loai, g.tangHienThi, g.sl,
      lam(g.dai), lam(g.dientich), lam(g.thetich),
      g.coTinhTay ? lam(g.tinhTay) : null,
      lech === null ? null : Math.round(lech * 10) / 10 + 0,
      g.coVanKhuon ? lam(g.vanKhuon) : null,
    ]);
    tongSL += g.sl; tongDT += g.dientich; tongTT += g.thetich; if (g.coVanKhuon) tongVK += g.vanKhuon;
  });
  bang.push([null, "Tổng", null, null, tongSL, null, lam(tongDT), lam(tongTT), null, null, lam(tongVK)]);

  const noiDung = taoXlsx(bang, [0, bang.length - 1], [6, 10, 38, 10, 8, 14, 14, 14, 16, 10, 16]);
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
      duLieu = chuanHoa(d);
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
  if (typeof DU_LIEU_REVIT !== "undefined") duLieu = chuanHoa(DU_LIEU_REVIT);
  napBoLoc();
  for (const id of ["chonNhom", "chonTang", "chiKetCau"]) document.getElementById(id).addEventListener("change", ve);
  document.getElementById("tuKhoa").addEventListener("input", ve);
  document.getElementById("nutXuat").addEventListener("click", xuatExcel);
  document.getElementById("chonFile").addEventListener("change", docFile);
  ve();
}

if (typeof module !== "undefined") module.exports = { chuanHoa, thetichTinhTay, vanKhuon, locCauKien, gomNhom, lechPhanTram, tongTheoNhom };
