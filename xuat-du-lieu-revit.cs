// =====================================================================
//  XUẤT DỮ LIỆU KHỐI LƯỢNG TỪ MÔ HÌNH REVIT RA FILE JSON
//  Dùng cho trang web "Bóc khối lượng từ mô hình Revit"
//
//  Cách chạy: gửi đoạn code này vào Revit qua công cụ MCP "send_code_to_revit"
//  (hoặc dán vào thân hàm Execute của một Revit add-in / macro).
//  Biến có sẵn: document = mô hình Revit đang mở.
//
//  Kết quả: file <tên mô hình>.json nằm cạnh file .rvt, gồm
//    - danh sách tầng (tên + cao độ)
//    - danh sách cấu kiện: id, nhóm, loại, tầng, thể tích, diện tích, chiều dài, vật liệu
//  Đơn vị trong Revit là feet  ->  đổi sang mét, m², m³.
// =====================================================================

const double FT = 0.3048;          // 1 ft  = 0.3048 m
const double FT2 = 0.09290304;     // 1 ft² = 0.09290304 m²
const double FT3 = 0.028316846592; // 1 ft³ = 0.028316846592 m³

// 1. Các nhóm cấu kiện cần lấy: (category Revit, tên nhóm tiếng Việt)
var nhomCanLay = new List<Tuple<BuiltInCategory, string>>
{
    Tuple.Create(BuiltInCategory.OST_StructuralFoundation, "Móng"),
    Tuple.Create(BuiltInCategory.OST_StructuralColumns, "Cột"),
    Tuple.Create(BuiltInCategory.OST_StructuralFraming, "Dầm"),
    Tuple.Create(BuiltInCategory.OST_Floors, "Sàn"),
    Tuple.Create(BuiltInCategory.OST_Walls, "Tường"),
    Tuple.Create(BuiltInCategory.OST_Doors, "Cửa đi"),
    Tuple.Create(BuiltInCategory.OST_Windows, "Cửa sổ"),
};

// Hàm phụ: viết chuỗi an toàn cho JSON (thêm \ trước " và \)
Func<string, string> js = s => "\"" + (s ?? "").Replace("\\", "\\\\").Replace("\"", "\\\"") + "\"";
// Hàm phụ: viết số với dấu chấm thập phân, làm tròn 4 chữ số
Func<double, string> so = x => Math.Round(x, 4).ToString(System.Globalization.CultureInfo.InvariantCulture);
// Hàm phụ: đọc một tham số kiểu số (trả 0 nếu không có)
Func<Element, BuiltInParameter, double> docSo = (e, bip) =>
{
    Parameter p = e.get_Parameter(bip);
    return (p != null && p.HasValue && p.StorageType == StorageType.Double) ? p.AsDouble() : 0;
};
// Hàm phụ: đọc tham số kiểu "tầng" (ElementId của Level)
Func<Element, BuiltInParameter, Level> docTang = (e, bip) =>
{
    Parameter p = e.get_Parameter(bip);
    if (p == null || p.StorageType != StorageType.ElementId) return null;
    return document.GetElement(p.AsElementId()) as Level;
};

// 2. Danh sách tầng, sắp theo cao độ
var dsTang = new FilteredElementCollector(document).OfClass(typeof(Level))
    .Cast<Level>().OrderBy(l => l.Elevation).ToList();

var sb = new System.Text.StringBuilder();
sb.Append("{\n");
sb.Append("  \"du_an\": " + js(document.Title) + ",\n");
sb.Append("  \"file\": " + js(document.PathName) + ",\n");
sb.Append("  \"xuat_luc\": " + js(DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")) + ",\n");
sb.Append("  \"phan_mem\": " + js("Autodesk Revit " + document.Application.VersionNumber) + ",\n");
sb.Append("  \"don_vi\": {\"the_tich\": \"m3\", \"dien_tich\": \"m2\", \"chieu_dai\": \"m\"},\n");
sb.Append("  \"tang\": [");
sb.Append(string.Join(", ", dsTang.Select(l => "{\"ten\": " + js(l.Name) + ", \"cao_do_m\": " + so(l.Elevation * FT) + "}")));
sb.Append("],\n");
sb.Append("  \"cau_kien\": [\n");

// 3. Duyệt từng nhóm, từng cấu kiện
int dem = 0;
var dong = new List<string>();
foreach (var nhom in nhomCanLay)
{
    var dsCauKien = new FilteredElementCollector(document)
        .OfCategory(nhom.Item1).WhereElementIsNotElementType().ToElements();

    foreach (Element e in dsCauKien)
    {
        ElementType kieu = document.GetElement(e.GetTypeId()) as ElementType;
        if (kieu == null) continue;

        // 3a. Tầng của cấu kiện: thử lần lượt các tham số tầng hay gặp
        Level tang = docTang(e, BuiltInParameter.FAMILY_BASE_LEVEL_PARAM)        // cột
                  ?? docTang(e, BuiltInParameter.INSTANCE_REFERENCE_LEVEL_PARAM)  // dầm
                  ?? docTang(e, BuiltInParameter.WALL_BASE_CONSTRAINT)            // tường
                  ?? docTang(e, BuiltInParameter.SCHEDULE_LEVEL_PARAM)
                  ?? document.GetElement(e.LevelId) as Level;

        // 3b. Khối lượng do Revit tính sẵn (đã trừ phần giao nhau giữa các cấu kiện)
        double V = docSo(e, BuiltInParameter.HOST_VOLUME_COMPUTED) * FT3;
        double A = docSo(e, BuiltInParameter.HOST_AREA_COMPUTED) * FT2;
        double L = docSo(e, BuiltInParameter.CURVE_ELEM_LENGTH) * FT;

        var t = new System.Text.StringBuilder();
        t.Append("    {\"id\": " + e.Id.Value);
        t.Append(", \"nhom\": " + js(nhom.Item2));
        t.Append(", \"family\": " + js(kieu.FamilyName));
        t.Append(", \"loai\": " + js(kieu.Name));
        t.Append(", \"tang\": " + js(tang != null ? tang.Name : ""));
        t.Append(", \"the_tich_m3\": " + so(V));
        t.Append(", \"dien_tich_m2\": " + so(A));
        t.Append(", \"chieu_dai_m\": " + so(L));

        // 3c. Cột: chiều cao thật = (cao độ đỉnh + offset) - (cao độ chân + offset)
        if (nhom.Item1 == BuiltInCategory.OST_StructuralColumns)
        {
            Level dinh = docTang(e, BuiltInParameter.FAMILY_TOP_LEVEL_PARAM);
            if (tang != null && dinh != null)
            {
                double cao = (dinh.Elevation + docSo(e, BuiltInParameter.FAMILY_TOP_LEVEL_OFFSET_PARAM))
                           - (tang.Elevation + docSo(e, BuiltInParameter.FAMILY_BASE_LEVEL_OFFSET_PARAM));
                t.Append(", \"cao_m\": " + so(cao * FT));
                t.Append(", \"tang_dau\": " + js(tang.Name) + ", \"tang_cuoi\": " + js(dinh.Name));
            }
        }

        // 3d. Vật liệu của cấu kiện và thể tích theo từng vật liệu
        var vl = new List<string>();
        foreach (ElementId mid in e.GetMaterialIds(false))
        {
            Material m = document.GetElement(mid) as Material;
            if (m == null) continue;
            vl.Add("{\"vat_lieu\": " + js(m.Name) + ", \"the_tich_m3\": " + so(e.GetMaterialVolume(mid) * FT3) + "}");
        }
        t.Append(", \"vat_lieu\": [" + string.Join(", ", vl) + "]}");

        dong.Add(t.ToString());
        dem++;
    }
}
sb.Append(string.Join(",\n", dong));
sb.Append("\n  ]\n}\n");

// 4. Ghi file JSON cạnh file .rvt (mô hình chưa lưu thì ghi ra Desktop)
string thuMuc = string.IsNullOrEmpty(document.PathName)
    ? Environment.GetFolderPath(Environment.SpecialFolder.Desktop)
    : System.IO.Path.GetDirectoryName(document.PathName);
string tenFile = System.IO.Path.Combine(thuMuc, document.Title.Replace(".rvt", "") + ".json");
System.IO.File.WriteAllText(tenFile, sb.ToString(), new System.Text.UTF8Encoding(false));

return "Đã xuất " + dem + " cấu kiện, " + dsTang.Count + " tầng ra file: " + tenFile;
