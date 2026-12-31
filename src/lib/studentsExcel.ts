/* ------------------------------------------------------------------ *
 *  Impor daftar siswa dari Excel (template: Nama, NIS, Jenis Kelamin)
 *  Memakai pustaka xlsx-js-style yang sudah dipakai untuk ekspor.
 * ------------------------------------------------------------------ */

export interface ParsedStudent {
  name: string;
  nis: string;
  gender: "L" | "P";
}

export interface StudentSheetResult {
  /** baris valid yang siap ditambahkan */
  rows: ParsedStudent[];
  /** baris dilewati karena NIS-nya sudah ada (di kelas ini / di berkas) */
  duplicates: number;
  /** baris berisi data tetapi tanpa nama */
  withoutName: number;
  /** baris contoh dari template (nama diawali kata "Contoh") */
  examples: number;
}

const NAME_HEADERS = ["nama", "namasiswa", "namalengkap", "namamurid", "namapesertadidik"];
const NIS_HEADERS = ["nis", "nisn", "nomorinduk", "nomorinduksiswa", "noinduk", "nomorinduknasional"];
const GENDER_HEADERS = ["jeniskelamin", "jk", "lp", "gender", "l/p"];

type XlsxLib = typeof import("xlsx-js-style");

async function loadXlsx(): Promise<XlsxLib> {
  // xlsx-js-style is published as CommonJS/UMD — unwrap the default export
  const mod = (await import("xlsx-js-style")) as unknown as { default?: XlsxLib } & XlsxLib;
  return (mod.default ?? mod) as XlsxLib;
}

function text(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).replace(/\s+/g, " ").trim();
}

/** kunci pembanding judul kolom: huruf kecil, tanpa spasi/tanda baca */
function headerKey(value: unknown): string {
  return text(value).toLowerCase().replace(/[^a-z0-9]/g, "");
}

function cleanNis(value: string): string {
  // angka dari Excel kadang terbaca sebagai "2025001.0"
  return value.replace(/^(\d+)\.0+$/, "$1");
}

function parseGender(value: string): "L" | "P" {
  const k = headerKey(value);
  if (["p", "perempuan", "wanita", "female", "f"].includes(k)) return "P";
  if (["l", "lakilaki", "laki", "pria", "male", "m"].includes(k)) return "L";
  return "L";
}

interface Columns {
  name: number;
  nis: number;
  gender: number;
}

/** Cari kolom Nama / NIS / Jenis Kelamin dari baris judul */
function findColumns(headerRow: unknown[]): Columns | null {
  let name = -1;
  let nis = -1;
  let gender = -1;

  headerRow.forEach((cell, idx) => {
    const k = headerKey(cell);
    if (!k) return;
    if (name < 0 && (NAME_HEADERS.includes(k) || (k.startsWith("nama") && !k.includes("kelas")))) {
      name = idx;
    } else if (nis < 0 && (NIS_HEADERS.includes(k) || k.startsWith("nis") || k.includes("nomorinduk"))) {
      nis = idx;
    } else if (
      gender < 0 &&
      (GENDER_HEADERS.includes(k) || k.includes("jeniskelamin") || k.includes("gender"))
    ) {
      gender = idx;
    }
  });

  if (name < 0 && nis < 0 && gender < 0) return null;
  return {
    name: name < 0 ? 0 : name,
    nis: nis < 0 ? -1 : nis,
    gender: gender < 0 ? -1 : gender,
  };
}

/**
 * Baca berkas Excel (atau CSV) berisi daftar siswa.
 * Kolom dikenali dari judulnya (Nama, NIS, Jenis Kelamin) sehingga urutan
 * kolom bebas; bila tidak ada baris judul, kolom dianggap berurutan
 * Nama | NIS | Jenis Kelamin.
 */
export async function parseStudentWorkbook(
  buffer: ArrayBuffer,
  existingNis: string[] = [],
): Promise<StudentSheetResult> {
  const XLSX = await loadXlsx();

  const wb = XLSX.read(new Uint8Array(buffer), { type: "array" });
  const sheetName =
    wb.SheetNames.find((n) => n.toLowerCase().includes("siswa")) ?? wb.SheetNames[0];
  if (!sheetName) throw new Error("Berkas kosong");
  const ws = wb.Sheets[sheetName];
  if (!ws) throw new Error("Lembar tidak ditemukan");

  const grid = XLSX.utils.sheet_to_json(ws, {
    header: 1,
    raw: false,
    defval: "",
    blankrows: false,
  }) as unknown[][];

  let headerRow = -1;
  let cols: Columns = { name: 0, nis: 1, gender: 2 };
  for (let i = 0; i < Math.min(grid.length, 10); i++) {
    const found = findColumns(grid[i] ?? []);
    if (found) {
      headerRow = i;
      cols = found;
      break;
    }
  }

  const rows: ParsedStudent[] = [];
  const seen = new Set(
    existingNis.map((n) => n.trim().toLowerCase()).filter((n) => n !== ""),
  );
  let duplicates = 0;
  let withoutName = 0;
  let examples = 0;

  for (let i = headerRow + 1; i < grid.length; i++) {
    const row = grid[i] ?? [];
    const name = text(row[cols.name]);
    const nisRaw = cols.nis >= 0 ? cleanNis(text(row[cols.nis])) : "";
    const genderRaw = cols.gender >= 0 ? text(row[cols.gender]) : "";

    if (!name) {
      if (row.some((c) => text(c) !== "")) withoutName++;
      continue;
    }
    if (name.toLowerCase().startsWith("contoh")) {
      examples++;
      continue;
    }
    if (nisRaw) {
      const key = nisRaw.toLowerCase();
      if (seen.has(key)) {
        duplicates++;
        continue;
      }
      seen.add(key);
    }
    rows.push({ name, nis: nisRaw, gender: parseGender(genderRaw) });
  }

  return { rows, duplicates, withoutName, examples };
}

/** Unduh template Excel berisi kolom Nama, NIS, dan Jenis Kelamin */
export async function downloadStudentTemplate(): Promise<void> {
  const XLSX = await loadXlsx();

  const sheet = XLSX.utils.aoa_to_sheet([
    ["Nama", "NIS", "Jenis Kelamin"],
    ["Contoh: Ahmad Fauzi", "2025001", "L"],
    ["Contoh: Siti Aminah", "2025002", "P"],
  ]);
  sheet["!cols"] = [{ wch: 34 }, { wch: 14 }, { wch: 16 }];

  for (const c of [0, 1, 2]) {
    const cell = sheet[XLSX.utils.encode_cell({ r: 0, c })];
    if (cell) {
      cell.s = {
        font: { bold: true },
        fill: { patternType: "solid", fgColor: { rgb: "F1F5F9" } },
        alignment: { horizontal: "left", vertical: "center" },
      };
    }
  }

  const guide = XLSX.utils.aoa_to_sheet([
    ["Petunjuk pengisian template siswa SiAjar"],
    [],
    ["1. Isi data mulai baris ke-2 pada lembar 'Siswa'."],
    ["2. Kolom Nama: nama lengkap siswa (wajib diisi)."],
    ["3. Kolom NIS: nomor induk siswa (boleh dikosongkan)."],
    ["4. Kolom Jenis Kelamin: tulis L (laki-laki) atau P (perempuan)."],
    ["5. Hapus 2 baris contoh (diawali kata 'Contoh') sebelum diunggah."],
    ["6. Jangan mengubah judul kolom: Nama, NIS, Jenis Kelamin."],
    ["7. Simpan berkas sebagai Excel (.xlsx)."],
    ["8. Di aplikasi: menu Kelas -> pilih kelas -> Impor Excel -> Pilih berkas Excel."],
  ]);
  guide["!cols"] = [{ wch: 76 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, "Siswa");
  XLSX.utils.book_append_sheet(wb, guide, "Petunjuk");
  XLSX.writeFile(wb, "template-siswa-siajar.xlsx");
}
