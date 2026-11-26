// Tên "ngăn kéo" trong bộ nhớ trình duyệt dùng để lưu dữ liệu
const KHOA_LUU = "danhSachCauKien";

// Danh sách cấu kiện: mỗi phần tử là một "đối tượng" gồm ten, dai, rong, cao, soluong
// Khi mở trang, đọc lại dữ liệu đã lưu lần trước (nếu có)
let danhSach = [];
const daLuu = localStorage.getItem(KHOA_LUU);
if (daLuu !== null) {
  danhSach = JSON.parse(daLuu);
}

function luuDuLieu() {
  localStorage.setItem(KHOA_LUU, JSON.stringify(danhSach));
}

// Tìm các phần tử trên trang
const nutThem = document.getElementById("nutThem");
const thongbao = document.getElementById("thongbao");
const thanBang = document.getElementById("thanBang");
const tong = document.getElementById("tong");

const nutXuat = document.getElementById("nutXuat");
const nutXoaHet = document.getElementById("nutXoaHet");

// Gắn sự kiện cho các nút
nutThem.addEventListener("click", themCauKien);
nutXuat.addEventListener("click", xuatExcel);
nutXoaHet.addEventListener("click", xoaHet);

function themCauKien() {
  const ten = document.getElementById("ten").value.trim();
  const dai = Number(document.getElementById("dai").value);
  const rong = Number(document.getElementById("rong").value);
  const cao = Number(document.getElementById("cao").value);
  const soluong = Number(document.getElementById("soluong").value);

  // Kiểm tra dữ liệu
  if (ten === "" || dai <= 0 || rong <= 0 || cao <= 0 || soluong <= 0) {
    thongbao.textContent = "Vui lòng nhập tên và 4 số lớn hơn 0.";
    return;
  }
  thongbao.textContent = "";

  // Thêm vào cuối danh sách
  danhSach.push({ ten: ten, dai: dai, rong: rong, cao: cao, soluong: soluong });

  // Xóa trắng các ô nhập để nhập cấu kiện tiếp theo
  document.getElementById("ten").value = "";
  document.getElementById("dai").value = "";
  document.getElementById("rong").value = "";
  document.getElementById("cao").value = "";
  document.getElementById("soluong").value = "";

  veBang();
}

function xoaCauKien(viTri) {
  // Xóa 1 phần tử tại vị trí viTri
  danhSach.splice(viTri, 1);
  veBang();
}

// Vẽ lại toàn bộ bảng từ danhSach
function veBang() {
  thanBang.innerHTML = "";
  let tongKhoiLuong = 0;

  for (let i = 0; i < danhSach.length; i++) {
    const ck = danhSach[i];
    const khoiLuong = ck.dai * ck.rong * ck.cao * ck.soluong;
    tongKhoiLuong = tongKhoiLuong + khoiLuong;

    const hang = document.createElement("tr");
    const cacO = [i + 1, ck.ten, ck.dai, ck.rong, ck.cao, ck.soluong, khoiLuong.toFixed(2)];
    for (const giaTri of cacO) {
      const o = document.createElement("td");
      o.textContent = giaTri;
      hang.appendChild(o);
    }

    // Ô chứa nút Xóa
    const oXoa = document.createElement("td");
    const nutXoa = document.createElement("button");
    nutXoa.textContent = "Xóa";
    nutXoa.addEventListener("click", function () {
      xoaCauKien(i);
    });
    oXoa.appendChild(nutXoa);
    hang.appendChild(oXoa);

    thanBang.appendChild(hang);
  }

  tong.textContent = "Tổng khối lượng: " + tongKhoiLuong.toFixed(2) + " m³";

  luuDuLieu();
}

function xoaHet() {
  // confirm() hiện hộp hỏi "OK / Cancel"
  if (danhSach.length > 0 && confirm("Xóa toàn bộ danh sách?")) {
    danhSach = [];
    veBang();
  }
}

function xuatExcel() {
  if (danhSach.length === 0) {
    thongbao.textContent = "Danh sách đang trống, chưa có gì để xuất.";
    return;
  }
  thongbao.textContent = "";

  // Mỗi hàng của Excel là một danh sách ô (số hoặc chữ)
  const bang = [["STT", "Tên", "Dài (m)", "Rộng (m)", "Cao (m)", "Số lượng", "Khối lượng (m3)"]];

  let tongKhoiLuong = 0;
  for (let i = 0; i < danhSach.length; i++) {
    const ck = danhSach[i];
    const khoiLuong = Math.round(ck.dai * ck.rong * ck.cao * ck.soluong * 100) / 100;
    tongKhoiLuong += khoiLuong;
    bang.push([i + 1, ck.ten, ck.dai, ck.rong, ck.cao, ck.soluong, khoiLuong]);
  }
  bang.push([null, null, null, null, null, "Tổng", Math.round(tongKhoiLuong * 100) / 100]);

  // Hàng 0 (tiêu đề) và hàng cuối (tổng) in đậm
  const noiDung = taoXlsx(bang, [0, bang.length - 1]);

  const file = new Blob([noiDung], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const duongDan = URL.createObjectURL(file);

  // Tạo một liên kết tải về "ảo" rồi tự bấm vào nó
  const lienKet = document.createElement("a");
  lienKet.href = duongDan;
  lienKet.download = "khoi-luong-be-tong.xlsx";
  lienKet.click();
  URL.revokeObjectURL(duongDan);
}

// Vẽ bảng ngay khi mở trang (để hiện dữ liệu đã lưu)
veBang();
