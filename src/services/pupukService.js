import { supabase } from '../lib/supabase';

/**
 * ==============================================================================
 * SERVICE LAYER: SIM PUPUK (3NF ARCHITECTURE)
 * Kumpulan fungsi komunikasi frontend ke database Supabase (3NF & Master CRUD)
 * ==============================================================================
 */

const SATUAN_STANDAR_VALID = ['kg', 'liter'];
const SATUAN_KEMASAN_VALID = ['kg', 'sak (50kg)', 'ton', 'liter'];
const DEFAULT_FAKTOR_SATUAN = { kg: 1, liter: 1, 'sak (50kg)': 50, ton: 1000 };
const STATUS_SUBSIDI_VALID = ['Subsidi', 'Non Subsidi'];
const BENTUK_PUPUK_VALID = ['Butiran/Granul', 'Prill', 'Cair', 'Kristal/Bubuk'];
const KATEGORI_TANAMAN_VALID = ['Tanaman Pangan', 'Hortikultura', 'Perkebunan'];
const STATUS_PERIODE_VALID = ['Aktif', 'Panen'];
const STATUS_JADWAL_VALID = ['Direncanakan', 'Selesai', 'Tertunda', 'Dibatalkan'];
const MIN_LUAS_LAHAN_HA = 0.0001;

const MASTER_PUPUK_SELECT = `
  id, kategori_id, nama_pupuk, status_subsidi, nama_lengkap, bentuk,
  satuan_standar, deskripsi, created_at, updated_at,
  kategori:kategori_pupuk (id, jenis, kode_unsur, nama_unsur, deskripsi)
`;

const STOK_GUDANG_SELECT = `
  id, pupuk_id, jumlah_stok, stok_minimum, satuan, harga_rata_rata_per_kg,
  lokasi_gudang, status_stok, updated_at,
  pupuk:master_pupuk (
    id, kategori_id, nama_pupuk, status_subsidi, nama_lengkap, bentuk, satuan_standar,
    kategori:kategori_pupuk (id, jenis, kode_unsur, nama_unsur)
  )
`;

const PERIODE_TANAM_SELECT = '*, lahan:master_lahan (*), tanaman:master_tanaman (*)';

// ==============================================================================
// HELPERS & VALIDATORS
// ==============================================================================

const getTodayIsoDate = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const generateRefNumber = (prefix) =>
  `${prefix}-${Date.now()}-${String(Math.floor(Math.random() * 1000)).padStart(3, '0')}`;

const isBlank = (v) => v === undefined || v === null || String(v).trim() === '';
const toTrimmedOrNull = (v) => (isBlank(v) ? null : String(v).trim());

const requireObject = (input, message) => {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error(message);
  return input;
};

const requireNonEmptyString = (value, label) => {
  const cleaned = toTrimmedOrNull(value);
  if (!cleaned) throw new Error(`${label} wajib diisi.`);
  return cleaned;
};

const resolveOptionalRefNumber = (value, prefix, label) => {
  if (typeof value === 'string' && value.trim() === '' && value.length > 0) {
    throw new Error(`${label} tidak boleh hanya berisi spasi.`);
  }
  return toTrimmedOrNull(value) || generateRefNumber(prefix);
};

const parseIsoDate = (value, label, { required = true, defaultToday = false } = {}) => {
  if (isBlank(value)) {
    if (defaultToday) return getTodayIsoDate();
    if (required) throw new Error(`${label} wajib diisi.`);
    return null;
  }
  const cleaned = String(value).trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(cleaned);
  if (!match) throw new Error(`${label} harus berformat YYYY-MM-DD yang valid.`);

  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw new Error(`${label} bukan tanggal kalender yang valid.`);
  }
  return cleaned;
};

const parseStrictBoolean = (value, label, { defaultValue } = {}) => {
  if (isBlank(value)) {
    if (defaultValue !== undefined) return defaultValue;
    throw new Error(`${label} harus berupa nilai boolean (true atau false).`);
  }
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;
  throw new Error(`${label} harus berupa nilai boolean (true atau false).`);
};

const parsePositiveNumber = (value, label) => {
  if (isBlank(value)) throw new Error(`${label} wajib diisi.`);
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`${label} harus berupa angka lebih besar dari 0.`);
  }
  return parsed;
};

const parseNonNegativeNumber = (value, label) => {
  if (isBlank(value)) throw new Error(`${label} wajib diisi.`);
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`${label} harus berupa angka 0 atau lebih.`);
  }
  return parsed;
};

const parseOptionalNonNegativeNumber = (value, label, fallback = null) =>
  isBlank(value) ? fallback : parseNonNegativeNumber(value, label);

const parseOptionalPositiveNumber = (value, label, min = 0) => {
  if (isBlank(value)) return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`${label} harus lebih besar dari 0, atau kosongkan bila tidak berlaku.`);
  }
  if (min > 0 && parsed < min) {
    throw new Error(`${label} minimal ${min} Ha agar tidak terbulatkan menjadi 0 di database, atau kosongkan bila non-lahan.`);
  }
  return parsed;
};

const parseOptionalPositiveInteger = (value, label) => {
  if (isBlank(value)) return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${label} harus berupa bilangan bulat lebih dari 0.`);
  }
  return parsed;
};

const validateEnum = (value, allowedValues, label) => {
  if (!allowedValues.includes(value)) {
    throw new Error(`${label} tidak valid. Pilihan yang tersedia: ${allowedValues.join(', ')}.`);
  }
  return value;
};

const sanitizeUpdateFields = (source, fieldValidators, emptyErrorMessage) => {
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    throw new Error(emptyErrorMessage);
  }
  const payload = {};
  for (const [key, validate] of Object.entries(fieldValidators)) {
    if (source[key] !== undefined) {
      payload[key] = validate(source[key]);
    }
  }
  if (Object.keys(payload).length === 0) throw new Error(emptyErrorMessage);
  return payload;
};

// ==============================================================================
// GENERIC SUPABASE CRUD HELPERS
// ==============================================================================

const fetchList = async (table, errorContext, { select = '*', orders = [], filters = [] } = {}) => {
  let query = supabase.from(table).select(select);
  for (const [op, col, val] of filters) query = query[op](col, val);
  for (const [col, ascending] of orders) query = query.order(col, { ascending });

  const { data, error } = await query;
  if (error) throw handleSupabaseError(error, errorContext);
  return data || [];
};

const fetchExistingById = async (table, id, columns, errorContext) => {
  const { data, error } = await supabase.from(table).select(columns).eq('id', id).single();
  if (error) throw handleSupabaseError(error, errorContext);
  return data;
};

const insertRecord = async (table, payload, errorContext, selectCols = '*') => {
  const { data, error } = await supabase.from(table).insert([payload]).select(selectCols).single();
  if (error) throw handleSupabaseError(error, errorContext);
  return data;
};

const updateRecordById = async (table, recordId, payload, errorContext, selectCols = '*') => {
  const { data, error } = await supabase
    .from(table)
    .update(payload)
    .eq('id', recordId)
    .select(selectCols)
    .single();
  if (error) throw handleSupabaseError(error, errorContext);
  return data;
};

const deleteRecordById = async (table, id, idLabel, errorContext) => {
  const recordId = requireNonEmptyString(id, idLabel);
  const { data, error } = await supabase.from(table).delete().eq('id', recordId).select().single();
  if (error) throw handleSupabaseError(error, errorContext);
  return data;
};

/**
 * Menerjemahkan error PostgreSQL / PostgREST menjadi pesan Error Bahasa Indonesia yang jelas.
 */
export const handleSupabaseError = (error, contextMessage = 'Terjadi kesalahan operasi database') => {
  if (!error) return new Error(contextMessage);

  const code = error.code || '';
  const rawMessage = error.message || '';
  const combined = `${rawMessage} ${error.details || ''}`.toLowerCase();

  if (code === 'P0001') {
    return new Error(rawMessage || `${contextMessage}: Operasi ditolak oleh aturan stok/validasi database.`);
  }
  if (code === '23505') {
    const hints = [
      ['kode_blok', 'Kode blok lahan sudah digunakan. Gunakan kode blok lain.'],
      ['nama_tanaman', 'Nama tanaman/varietas sudah terdaftar.'],
      ['nama_supplier', 'Nama supplier sudah terdaftar.'],
      ['no_transaksi', 'Nomor transaksi pembelian sudah terdaftar.'],
      ['no_pemakaian', 'Nomor pemakaian pupuk sudah terdaftar.'],
    ];
    for (const [field, msg] of hints) {
      if (combined.includes(field)) return new Error(`${contextMessage}: ${msg}`);
    }
    return new Error(`${contextMessage}: Data duplikat terdeteksi pada kolom unik.`);
  }
  if (code === '23503') {
    if (combined.includes('is still referenced') || combined.includes('update or delete on table')) {
      return new Error(
        `${contextMessage}: Data tidak dapat dihapus karena masih digunakan oleh periode tanam, jadwal, atau riwayat transaksi.`
      );
    }
    return new Error(`${contextMessage}: Data referensi yang dipilih tidak ditemukan atau tidak valid.`);
  }
  if (code === '23514') {
    const checkHints = [
      ['luas_lahan_ha', `Luas lahan (Ha) minimal ${MIN_LUAS_LAHAN_HA} Ha, atau kosongkan untuk non-lahan.`],
      ['chk_periode_tanam_tanggal', 'Tanggal panen tidak boleh lebih awal dari tanggal tanam.'],
      ['tanggal_panen', 'Tanggal panen tidak boleh lebih awal dari tanggal tanam.'],
      ['jumlah_kemasan', 'Jumlah/dosis harus lebih besar dari 0.'],
      ['jumlah_pakai_kg', 'Jumlah/dosis harus lebih besar dari 0.'],
      ['target_dosis_kg', 'Jumlah/dosis harus lebih besar dari 0.'],
      ['harga_per_kemasan', 'Harga per kemasan tidak boleh bernilai negatif.'],
      ['siklus_panen_hari', 'Siklus panen (hari) harus lebih besar dari 0.'],
    ];
    for (const [field, msg] of checkHints) {
      if (combined.includes(field)) return new Error(`${contextMessage}: ${msg}`);
    }
    return new Error(`${contextMessage}: Nilai input melanggar batas validasi database.`);
  }
  if (code === '23502') {
    const colInfo = error.column ? ` (${error.column})` : '';
    return new Error(`${contextMessage}: Terdapat data wajib yang belum diisi${colInfo}.`);
  }
  if (code === '22007' || code === '22008') {
    return new Error(`${contextMessage}: Format atau nilai tanggal tidak valid (gunakan format YYYY-MM-DD).`);
  }
  if (code === '22P02') {
    return new Error(`${contextMessage}: Format input atau ID referensi tidak valid.`);
  }
  if (code === 'PGRST116') {
    return new Error(`${contextMessage}: Data yang diminta tidak ditemukan.`);
  }
  if (code === 'PGRST204' || code === '42703' || code === '42P01') {
    return new Error(
      `${contextMessage}: Struktur kolom/view database tidak sinkron (${rawMessage}). Pastikan migrasi 3NF dan reload schema Supabase sudah dijalankan.`
    );
  }
  return new Error(rawMessage ? `${contextMessage}: ${rawMessage}` : contextMessage);
};

/**
 * Mempertahankan seluruh field datar view 3NF dan menyertakan objek alias `pupuk`
 * agar komponen riwayat & ekspor yang belum direfaktor tetap kompatibel.
 */
export const mapViewRowWithPupukAlias = (row) => {
  if (!row) return row;
  return {
    ...row,
    pupuk: {
      id: row.pupuk_id,
      nama_pupuk: row.nama_pupuk,
      nama_lengkap: row.nama_pupuk_lengkap,
      status_subsidi: row.status_subsidi,
      bentuk: row.bentuk,
      satuan_standar: row.satuan_pupuk,
      kategori: { jenis: row.jenis_pupuk, kode_unsur: row.kode_unsur, nama_unsur: row.nama_unsur },
    },
  };
};

// ==============================================================================
// VALIDATOR SPECS (SINGLE SOURCE OF TRUTH UNTUK CREATE & UPDATE)
// ==============================================================================

const TRANSAKSI_BELI_VALIDATORS = {
  pupuk_id: (v) => requireNonEmptyString(v, 'Pupuk'),
  supplier_id: toTrimmedOrNull,
  tanggal_beli: (v) => parseIsoDate(v, 'Tanggal pembelian'),
  jumlah_kemasan: (v) => parsePositiveNumber(v, 'Jumlah kemasan'),
  satuan_kemasan: (v) => validateEnum(v, SATUAN_KEMASAN_VALID, 'Satuan kemasan'),
  faktor_pengali: (v) => parsePositiveNumber(v, 'Faktor pengali'),
  harga_per_kemasan: (v) => parseNonNegativeNumber(v, 'Harga per kemasan'),
  update_stok_minimum: (v) => parseOptionalNonNegativeNumber(v, 'Stok minimum'),
  catatan: toTrimmedOrNull,
};

// ADR-006: pupuk_id dikunci pada koreksi riwayat pemakaian agar biaya_per_kg historis tidak melenceng
const PEMAKAIAN_UPDATE_VALIDATORS = {
  periode_tanam_id: (v) => requireNonEmptyString(v, 'Periode tanam'),
  tanggal_pemupukan: (v) => parseIsoDate(v, 'Tanggal pemupukan'),
  jumlah_pakai_kg: (v) => parsePositiveNumber(v, 'Jumlah pemakaian (kg)'),
  keterangan: toTrimmedOrNull,
};

const LAHAN_VALIDATORS = {
  kode_blok: (v) => requireNonEmptyString(v, 'Kode blok'),
  nama_lahan: (v) => requireNonEmptyString(v, 'Nama lahan'),
  luas_lahan_ha: (v) => parseOptionalPositiveNumber(v, 'Luas lahan (Ha)', MIN_LUAS_LAHAN_HA),
  lokasi: toTrimmedOrNull,
  status_aktif: (v) => parseStrictBoolean(v, 'Status aktif lahan'),
};

// Catatan skema: master_tanaman tidak memiliki kolom updated_at
const TANAMAN_VALIDATORS = {
  nama_tanaman: (v) => requireNonEmptyString(v, 'Nama tanaman'),
  kategori: (v) => validateEnum(v, KATEGORI_TANAMAN_VALID, 'Kategori tanaman'),
  siklus_panen_hari: (v) => parseOptionalPositiveInteger(v, 'Siklus panen (hari)'),
  deskripsi: toTrimmedOrNull,
};

const PERIODE_TANAM_VALIDATORS = {
  lahan_id: (v) => requireNonEmptyString(v, 'Blok lahan'),
  tanaman_id: (v) => requireNonEmptyString(v, 'Komoditas tanaman'),
  tanggal_tanam: (v) => parseIsoDate(v, 'Tanggal tanam'),
  tanggal_panen: (v) => parseIsoDate(v, 'Tanggal panen', { required: false }),
  status: (v) => validateEnum(v, STATUS_PERIODE_VALID, 'Status periode tanam'),
  catatan: toTrimmedOrNull,
};

const SUPPLIER_VALIDATORS = {
  nama_supplier: (v) => requireNonEmptyString(v, 'Nama supplier'),
  kontak_person: toTrimmedOrNull,
  no_telepon: toTrimmedOrNull,
  alamat: toTrimmedOrNull,
  status_resmi: (v) => parseStrictBoolean(v, 'Status resmi supplier'),
  catatan: toTrimmedOrNull,
};

const JADWAL_VALIDATORS = {
  pupuk_id: (v) => requireNonEmptyString(v, 'Pupuk'),
  periode_tanam_id: (v) => requireNonEmptyString(v, 'Periode tanam'),
  tanggal_rencana: (v) => parseIsoDate(v, 'Tanggal rencana pemupukan'),
  target_dosis_kg: (v) => parsePositiveNumber(v, 'Target dosis (kg)'),
  status: (v) => validateEnum(v, STATUS_JADWAL_VALID, 'Status jadwal pemupukan'),
  catatan: toTrimmedOrNull,
};

// ==============================================================================
// A. KATALOG PUPUK, KATEGORI & STOK GUDANG
// ==============================================================================

export const getCatalogPupuk = () =>
  fetchList('master_pupuk', 'Gagal mengambil katalog pupuk', {
    select: MASTER_PUPUK_SELECT,
    orders: [['nama_pupuk', true]],
  });

export const getKategoriList = () =>
  fetchList('kategori_pupuk', 'Gagal mengambil kategori pupuk', {
    orders: [['jenis', true], ['kode_unsur', true]],
  });

export const createMasterPupuk = async (pupukData) => {
  const input = requireObject(pupukData, 'Data master pupuk tidak valid.');
  const {
    kategori_id,
    nama_pupuk,
    status_subsidi = 'Non Subsidi',
    bentuk = 'Butiran/Granul',
    satuan_standar = 'kg',
    deskripsi = null,
    stok_minimum = 10,
    lokasi_gudang = 'Gudang Utama',
  } = input;

  const cleanKategoriId = requireNonEmptyString(kategori_id, 'Kategori unsur hara');
  const cleanNamaPupuk = requireNonEmptyString(nama_pupuk, 'Nama pupuk');
  const cleanSubsidi = validateEnum(status_subsidi, STATUS_SUBSIDI_VALID, 'Status subsidi');
  const cleanBentuk = validateEnum(bentuk, BENTUK_PUPUK_VALID, 'Bentuk pupuk');
  const cleanSatuan = validateEnum(
    requireNonEmptyString(satuan_standar, 'Satuan standar').toLowerCase(),
    SATUAN_STANDAR_VALID,
    'Satuan standar'
  );
  const cleanStokMinimum = parseOptionalNonNegativeNumber(stok_minimum, 'Stok minimum', 10);
  const cleanLokasi = requireNonEmptyString(lokasi_gudang, 'Lokasi gudang');

  // Cegah duplikasi varian (nama_pupuk case-insensitive + status_subsidi + bentuk)
  const { data: sameVariants, error: dupError } = await supabase
    .from('master_pupuk')
    .select('id, nama_pupuk')
    .eq('status_subsidi', cleanSubsidi)
    .eq('bentuk', cleanBentuk);
  if (dupError) throw handleSupabaseError(dupError, 'Gagal memeriksa duplikat master pupuk');

  const duplicate = (sameVariants || []).find(
    (item) => String(item.nama_pupuk || '').trim().toLowerCase() === cleanNamaPupuk.toLowerCase()
  );
  if (duplicate) {
    throw new Error(`Pupuk "${cleanNamaPupuk}" (${cleanSubsidi}, ${cleanBentuk}) sudah terdaftar di katalog.`);
  }

  const createdPupuk = await insertRecord(
    'master_pupuk',
    {
      kategori_id: cleanKategoriId,
      nama_pupuk: cleanNamaPupuk,
      status_subsidi: cleanSubsidi,
      bentuk: cleanBentuk,
      satuan_standar: cleanSatuan,
      deskripsi: toTrimmedOrNull(deskripsi),
    },
    'Gagal menambahkan master pupuk baru',
    MASTER_PUPUK_SELECT
  );

  // master_pupuk tidak memiliki trigger auto-stok, jadi baris stok awal (0) harus dibuat eksplisit
  const { data: createdStok, error: stokError } = await supabase
    .from('stok_gudang')
    .insert([
      {
        pupuk_id: createdPupuk.id,
        jumlah_stok: 0,
        stok_minimum: cleanStokMinimum,
        satuan: cleanSatuan,
        harga_rata_rata_per_kg: 0,
        lokasi_gudang: cleanLokasi,
      },
    ])
    .select()
    .single();

  if (stokError) {
    const { error: rollbackError } = await supabase
      .from('master_pupuk')
      .delete()
      .eq('id', createdPupuk.id);
    if (rollbackError) {
      throw new Error(
        `Gagal membuat stok awal gudang (${stokError.message}) dan gagal melakukan rollback data pupuk (${rollbackError.message}).`
      );
    }
    throw handleSupabaseError(
      stokError,
      'Gagal menginisialisasi stok gudang untuk pupuk baru (perubahan dibatalkan)'
    );
  }

  return { ...createdPupuk, stok_gudang: createdStok };
};

export const getStokGudang = () =>
  fetchList('stok_gudang', 'Gagal mengambil data stok gudang', {
    select: STOK_GUDANG_SELECT,
    orders: [['jumlah_stok', true]],
  });

export const getPupukTersedia = () =>
  fetchList('stok_gudang', 'Gagal mengambil stok pupuk tersedia', {
    select: STOK_GUDANG_SELECT,
    filters: [['gt', 'jumlah_stok', 0]],
    orders: [['jumlah_stok', false]],
  });

// ==============================================================================
// B. TRANSAKSI PEMBELIAN (RESTOCK MASUK - 3NF)
// ==============================================================================

export const createTransaksiBeli = async (pembelianData) => {
  const input = requireObject(pembelianData, 'Data transaksi pembelian tidak valid.');
  const satuanKemasan = TRANSAKSI_BELI_VALIDATORS.satuan_kemasan(input.satuan_kemasan || 'kg');
  const rawFaktor = isBlank(input.faktor_pengali)
    ? DEFAULT_FAKTOR_SATUAN[satuanKemasan]
    : input.faktor_pengali;

  const payload = {
    no_transaksi: resolveOptionalRefNumber(input.no_transaksi, 'TB', 'Nomor transaksi'),
    pupuk_id: TRANSAKSI_BELI_VALIDATORS.pupuk_id(input.pupuk_id),
    supplier_id: toTrimmedOrNull(input.supplier_id),
    tanggal_beli: parseIsoDate(input.tanggal_beli, 'Tanggal pembelian', { defaultToday: true }),
    jumlah_kemasan: TRANSAKSI_BELI_VALIDATORS.jumlah_kemasan(input.jumlah_kemasan),
    satuan_kemasan: satuanKemasan,
    faktor_pengali: parsePositiveNumber(rawFaktor, 'Faktor pengali konversi'),
    harga_per_kemasan: TRANSAKSI_BELI_VALIDATORS.harga_per_kemasan(input.harga_per_kemasan),
    update_stok_minimum: parseOptionalNonNegativeNumber(input.update_stok_minimum, 'Stok minimum baru'),
    catatan: toTrimmedOrNull(input.catatan),
  };

  return insertRecord('transaksi_beli', payload, 'Gagal menyimpan transaksi pembelian');
};

export const updateTransaksiBeli = async (id, updatedFields, alasanKoreksi) => {
  const recordId = requireNonEmptyString(id, 'ID transaksi pembelian');
  const cleanAlasan = requireNonEmptyString(alasanKoreksi, 'Alasan koreksi');
  const input = requireObject(updatedFields, 'Tidak ada perubahan kolom pembelian yang valid.');
  const syncFaktorWithSatuan = input.satuan_kemasan !== undefined && isBlank(input.faktor_pengali);

  const validators = syncFaktorWithSatuan
    ? Object.fromEntries(Object.entries(TRANSAKSI_BELI_VALIDATORS).filter(([k]) => k !== 'faktor_pengali'))
    : TRANSAKSI_BELI_VALIDATORS;

  const payload = sanitizeUpdateFields(input, validators, 'Tidak ada perubahan kolom pembelian yang valid.');

  if (syncFaktorWithSatuan) {
    const existing = await fetchExistingById(
      'transaksi_beli',
      recordId,
      'id, satuan_kemasan',
      'Gagal memeriksa transaksi pembelian sebelum koreksi'
    );
    if (payload.satuan_kemasan !== existing.satuan_kemasan) {
      payload.faktor_pengali = DEFAULT_FAKTOR_SATUAN[payload.satuan_kemasan];
    } else if (input.faktor_pengali !== undefined) {
      payload.faktor_pengali = parsePositiveNumber(input.faktor_pengali, 'Faktor pengali');
    }
  }

  return updateRecordById(
    'transaksi_beli',
    recordId,
    { ...payload, alasan_koreksi: cleanAlasan },
    'Gagal mengoreksi transaksi pembelian'
  );
};

export const getRiwayatBeli = async () => {
  const rows = await fetchList('v_transaksi_beli', 'Gagal mengambil riwayat pembelian', {
    orders: [['tanggal_beli', false], ['created_at', false]],
  });
  return rows.map(mapViewRowWithPupukAlias);
};

// ==============================================================================
// C. TRANSAKSI PEMAKAIAN PUPUK & REKAP ANALISIS LAHAN (3NF)
// ==============================================================================

export const createPemakaianPupuk = async (pemakaianData) => {
  const input = requireObject(pemakaianData, 'Data transaksi pemakaian tidak valid.');
  const payload = {
    no_pemakaian: resolveOptionalRefNumber(input.no_pemakaian, 'PK', 'Nomor pemakaian'),
    pupuk_id: requireNonEmptyString(input.pupuk_id, 'Pupuk'),
    periode_tanam_id: requireNonEmptyString(input.periode_tanam_id, 'Periode tanam / blok lahan'),
    tanggal_pemupukan: parseIsoDate(input.tanggal_pemupukan, 'Tanggal pemupukan', { defaultToday: true }),
    jumlah_pakai_kg: PEMAKAIAN_UPDATE_VALIDATORS.jumlah_pakai_kg(input.jumlah_pakai_kg),
    keterangan: toTrimmedOrNull(input.keterangan),
  };

  return insertRecord('pemakaian_pupuk', payload, 'Gagal menyimpan transaksi pemakaian pupuk');
};

export const updatePemakaianPupuk = async (id, updatedFields, alasanKoreksi) => {
  const recordId = requireNonEmptyString(id, 'ID pemakaian pupuk');
  const cleanAlasan = requireNonEmptyString(alasanKoreksi, 'Alasan koreksi');

  // ADR-006: tolak perubahan pupuk_id sebelum validasi payload lain
  if (
    updatedFields &&
    typeof updatedFields === 'object' &&
    !Array.isArray(updatedFields) &&
    updatedFields.pupuk_id !== undefined
  ) {
    const existing = await fetchExistingById(
      'pemakaian_pupuk',
      recordId,
      'id, pupuk_id',
      'Gagal memeriksa data pemakaian pupuk sebelum koreksi'
    );
    const requestedPupukId = toTrimmedOrNull(updatedFields.pupuk_id);
    if (!requestedPupukId || requestedPupukId !== existing.pupuk_id) {
      throw new Error(
        'Jenis pupuk pada riwayat pemakaian tidak dapat diubah karena biaya/kg terikat pada HPP saat transaksi dicatat. Hapus atau buat transaksi koreksi terpisah.'
      );
    }
  }

  const payload = sanitizeUpdateFields(
    updatedFields,
    PEMAKAIAN_UPDATE_VALIDATORS,
    'Tidak ada perubahan kolom pemakaian yang valid.'
  );

  return updateRecordById(
    'pemakaian_pupuk',
    recordId,
    { ...payload, alasan_koreksi: cleanAlasan },
    'Gagal mengoreksi data pemakaian pupuk'
  );
};

export const getRiwayatPemakaian = async () => {
  const rows = await fetchList('v_pemakaian_pupuk', 'Gagal mengambil riwayat pemakaian pupuk', {
    orders: [['tanggal_pemupukan', false], ['created_at', false]],
  });
  return rows.map(mapViewRowWithPupukAlias);
};

export const getRekapAnalisisLahan = () =>
  fetchList('v_analisis_lahan', 'Gagal mengambil rekap analisis lahan', {
    orders: [['kode_blok', true], ['tanggal_tanam', false]],
  });

// ==============================================================================
// D. MASTER LAHAN / BLOK PERTANIAN CRUD
// ==============================================================================

export const getMasterLahan = ({ hanyaAktif = false } = {}) =>
  fetchList('master_lahan', 'Gagal mengambil data master lahan', {
    filters: hanyaAktif ? [['eq', 'status_aktif', true]] : [],
    orders: [['status_aktif', false], ['kode_blok', true]],
  });

export const createMasterLahan = async (lahanData) => {
  const input = requireObject(lahanData, 'Data lahan tidak valid.');
  const payload = {
    kode_blok: LAHAN_VALIDATORS.kode_blok(input.kode_blok),
    nama_lahan: LAHAN_VALIDATORS.nama_lahan(input.nama_lahan),
    luas_lahan_ha: LAHAN_VALIDATORS.luas_lahan_ha(input.luas_lahan_ha),
    lokasi: LAHAN_VALIDATORS.lokasi(input.lokasi),
    status_aktif: parseStrictBoolean(input.status_aktif, 'Status aktif lahan', { defaultValue: true }),
  };
  return insertRecord('master_lahan', payload, 'Gagal menambah data lahan');
};

export const updateMasterLahan = async (id, fields) => {
  const recordId = requireNonEmptyString(id, 'ID lahan');
  const payload = sanitizeUpdateFields(
    fields,
    LAHAN_VALIDATORS,
    'Tidak ada perubahan data lahan yang valid.'
  );
  return updateRecordById('master_lahan', recordId, payload, 'Gagal memperbarui data lahan');
};

export const toggleStatusLahan = async (id, statusAktif) => {
  const recordId = requireNonEmptyString(id, 'ID lahan');
  const cleanStatus = parseStrictBoolean(statusAktif, 'Status aktif lahan');
  return updateRecordById(
    'master_lahan',
    recordId,
    { status_aktif: cleanStatus },
    'Gagal mengubah status aktif lahan'
  );
};

export const deleteMasterLahan = (id) =>
  deleteRecordById('master_lahan', id, 'ID lahan', 'Gagal menghapus data lahan');

// ==============================================================================
// E. MASTER TANAMAN / KOMODITAS CRUD (Tanpa Kolom updated_at)
// ==============================================================================

export const getMasterTanaman = () =>
  fetchList('master_tanaman', 'Gagal mengambil data master tanaman', {
    orders: [['nama_tanaman', true]],
  });

export const createMasterTanaman = async (tanamanData) => {
  const input = requireObject(tanamanData, 'Data tanaman tidak valid.');
  const payload = {
    nama_tanaman: TANAMAN_VALIDATORS.nama_tanaman(input.nama_tanaman),
    kategori: TANAMAN_VALIDATORS.kategori(input.kategori || 'Tanaman Pangan'),
    siklus_panen_hari: TANAMAN_VALIDATORS.siklus_panen_hari(input.siklus_panen_hari),
    deskripsi: TANAMAN_VALIDATORS.deskripsi(input.deskripsi),
  };
  return insertRecord('master_tanaman', payload, 'Gagal menambah data tanaman');
};

export const updateMasterTanaman = async (id, fields) => {
  const recordId = requireNonEmptyString(id, 'ID tanaman');
  const payload = sanitizeUpdateFields(
    fields,
    TANAMAN_VALIDATORS,
    'Tidak ada perubahan data tanaman yang valid.'
  );
  return updateRecordById('master_tanaman', recordId, payload, 'Gagal memperbarui data tanaman');
};

export const deleteMasterTanaman = (id) =>
  deleteRecordById('master_tanaman', id, 'ID tanaman', 'Gagal menghapus data tanaman');

// ==============================================================================
// F. PERIODE TANAM (SIKLUS TANAM AKTIF & HISTORI PANEN)
// ==============================================================================

export const getPeriodeTanam = async ({ hanyaAktif = false, hanyaLahanAktif = false } = {}) => {
  const rows = await fetchList('periode_tanam', 'Gagal mengambil data periode tanam', {
    select: PERIODE_TANAM_SELECT,
    filters: hanyaAktif ? [['eq', 'status', 'Aktif']] : [],
    orders: [['tanggal_tanam', false], ['created_at', false]],
  });

  const filtered = hanyaLahanAktif ? rows.filter((item) => item.lahan?.status_aktif === true) : rows;
  return [...filtered].sort((a, b) => {
    const rankDiff = (a.status === 'Aktif' ? 0 : 1) - (b.status === 'Aktif' ? 0 : 1);
    if (rankDiff !== 0) return rankDiff;
    const tanamCmp = String(b.tanggal_tanam || '').localeCompare(String(a.tanggal_tanam || ''));
    return tanamCmp !== 0 ? tanamCmp : String(b.created_at || '').localeCompare(String(a.created_at || ''));
  });
};

export const createPeriodeTanam = async (periodeData) => {
  const input = requireObject(periodeData, 'Data periode tanam tidak valid.');
  const lahanId = PERIODE_TANAM_VALIDATORS.lahan_id(input.lahan_id);
  const tanamanId = PERIODE_TANAM_VALIDATORS.tanaman_id(input.tanaman_id);
  const tanggalTanam = parseIsoDate(input.tanggal_tanam, 'Tanggal tanam', { defaultToday: true });
  const rawTanggalPanen = PERIODE_TANAM_VALIDATORS.tanggal_panen(input.tanggal_panen);
  const status = PERIODE_TANAM_VALIDATORS.status(input.status || (rawTanggalPanen ? 'Panen' : 'Aktif'));

  if (status === 'Aktif' && rawTanggalPanen) {
    throw new Error('Periode tanam berstatus Aktif tidak boleh memiliki tanggal panen.');
  }
  if (status === 'Panen' && !rawTanggalPanen) {
    throw new Error('Tanggal panen wajib diisi saat membuat periode tanam berstatus Panen.');
  }
  const tanggalPanen = status === 'Aktif' ? null : rawTanggalPanen;
  if (tanggalPanen && tanggalPanen < tanggalTanam) {
    throw new Error('Tanggal panen tidak boleh lebih awal dari tanggal tanam.');
  }

  return insertRecord(
    'periode_tanam',
    {
      lahan_id: lahanId,
      tanaman_id: tanamanId,
      tanggal_tanam: tanggalTanam,
      tanggal_panen: tanggalPanen,
      status,
      catatan: PERIODE_TANAM_VALIDATORS.catatan(input.catatan),
    },
    'Gagal membuat periode tanam baru',
    PERIODE_TANAM_SELECT
  );
};

export const panenPeriodeTanam = async (id, tanggalPanen, catatan) => {
  const recordId = requireNonEmptyString(id, 'ID periode tanam');
  const cleanTanggalPanen = parseIsoDate(tanggalPanen, 'Tanggal panen', { defaultToday: true });

  const existing = await fetchExistingById(
    'periode_tanam',
    recordId,
    'id, status, tanggal_tanam, tanggal_panen',
    'Gagal memeriksa status periode tanam sebelum panen'
  );
  if (existing.status === 'Panen') {
    throw new Error('Periode tanam ini sudah berstatus Panen dan tidak dapat dipanen ulang.');
  }
  if (cleanTanggalPanen < existing.tanggal_tanam) {
    throw new Error(
      `Tanggal panen (${cleanTanggalPanen}) tidak boleh lebih awal dari tanggal tanam (${existing.tanggal_tanam}).`
    );
  }

  const payload = { status: 'Panen', tanggal_panen: cleanTanggalPanen };
  if (catatan !== undefined) payload.catatan = toTrimmedOrNull(catatan);

  return updateRecordById(
    'periode_tanam',
    recordId,
    payload,
    'Gagal menyelesaikan panen periode tanam',
    PERIODE_TANAM_SELECT
  );
};

export const updatePeriodeTanam = async (id, fields) => {
  const recordId = requireNonEmptyString(id, 'ID periode tanam');
  const payload = sanitizeUpdateFields(
    fields,
    PERIODE_TANAM_VALIDATORS,
    'Tidak ada perubahan data periode tanam yang valid.'
  );

  const existing = await fetchExistingById(
    'periode_tanam',
    recordId,
    'id, status, tanggal_tanam, tanggal_panen',
    'Gagal memeriksa data periode tanam sebelum pembaruan'
  );

  const nextStatus = payload.status ?? existing.status;
  if (nextStatus === 'Aktif') {
    if (payload.status === undefined && payload.tanggal_panen) {
      throw new Error(
        'Periode tanam berstatus Aktif tidak boleh memiliki tanggal panen; ubah status ke Panen terlebih dahulu.'
      );
    }
    payload.tanggal_panen = null;
  }

  const nextTanggalTanam = payload.tanggal_tanam ?? existing.tanggal_tanam;
  const nextTanggalPanen =
    payload.tanggal_panen !== undefined ? payload.tanggal_panen : existing.tanggal_panen;

  if (nextStatus === 'Panen' && !nextTanggalPanen) {
    throw new Error('Tanggal panen wajib diisi saat status periode tanam adalah Panen.');
  }
  if (nextTanggalPanen && nextTanggalPanen < nextTanggalTanam) {
    throw new Error(
      `Tanggal panen (${nextTanggalPanen}) tidak boleh lebih awal dari tanggal tanam (${nextTanggalTanam}).`
    );
  }

  return updateRecordById(
    'periode_tanam',
    recordId,
    payload,
    'Gagal memperbarui periode tanam',
    PERIODE_TANAM_SELECT
  );
};

export const deletePeriodeTanam = (id) =>
  deleteRecordById('periode_tanam', id, 'ID periode tanam', 'Gagal menghapus periode tanam');

// ==============================================================================
// G. MASTER SUPPLIER CRUD
// ==============================================================================

export const getMasterSupplier = ({ hanyaResmi = false } = {}) =>
  fetchList('master_supplier', 'Gagal mengambil data supplier', {
    filters: hanyaResmi ? [['eq', 'status_resmi', true]] : [],
    orders: [['status_resmi', false], ['nama_supplier', true]],
  });

export const createMasterSupplier = async (supplierData) => {
  const input = requireObject(supplierData, 'Data supplier tidak valid.');
  const payload = {
    nama_supplier: SUPPLIER_VALIDATORS.nama_supplier(input.nama_supplier),
    kontak_person: SUPPLIER_VALIDATORS.kontak_person(input.kontak_person),
    no_telepon: SUPPLIER_VALIDATORS.no_telepon(input.no_telepon),
    alamat: SUPPLIER_VALIDATORS.alamat(input.alamat),
    status_resmi: parseStrictBoolean(input.status_resmi, 'Status resmi supplier', { defaultValue: true }),
    catatan: SUPPLIER_VALIDATORS.catatan(input.catatan),
  };
  return insertRecord('master_supplier', payload, 'Gagal menambah supplier baru');
};

export const updateMasterSupplier = async (id, fields) => {
  const recordId = requireNonEmptyString(id, 'ID supplier');
  const payload = sanitizeUpdateFields(
    fields,
    SUPPLIER_VALIDATORS,
    'Tidak ada perubahan data supplier yang valid.'
  );
  return updateRecordById('master_supplier', recordId, payload, 'Gagal memperbarui data supplier');
};

export const deleteMasterSupplier = (id) =>
  deleteRecordById('master_supplier', id, 'ID supplier', 'Gagal menghapus supplier');

// ==============================================================================
// H. JADWAL PEMUPUKAN (PERENCANAAN AGRONOMI 3NF)
// ==============================================================================

export const getJadwalPemupukan = () =>
  fetchList('v_jadwal_pemupukan', 'Gagal mengambil jadwal pemupukan', {
    orders: [['tanggal_rencana', true], ['created_at', false]],
  });

export const createJadwalPemupukan = async (jadwalData) => {
  const input = requireObject(jadwalData, 'Data jadwal pemupukan tidak valid.');
  const payload = {
    pupuk_id: JADWAL_VALIDATORS.pupuk_id(input.pupuk_id),
    periode_tanam_id: JADWAL_VALIDATORS.periode_tanam_id(input.periode_tanam_id),
    tanggal_rencana: JADWAL_VALIDATORS.tanggal_rencana(input.tanggal_rencana),
    target_dosis_kg: JADWAL_VALIDATORS.target_dosis_kg(input.target_dosis_kg),
    status: JADWAL_VALIDATORS.status(input.status || 'Direncanakan'),
    catatan: JADWAL_VALIDATORS.catatan(input.catatan),
  };
  return insertRecord('jadwal_pemupukan', payload, 'Gagal membuat jadwal pemupukan');
};

export const updateJadwalPemupukan = async (id, fields) => {
  const recordId = requireNonEmptyString(id, 'ID jadwal pemupukan');
  const payload = sanitizeUpdateFields(
    fields,
    JADWAL_VALIDATORS,
    'Tidak ada perubahan data jadwal pemupukan yang valid.'
  );
  return updateRecordById('jadwal_pemupukan', recordId, payload, 'Gagal memperbarui jadwal pemupukan');
};

export const deleteJadwalPemupukan = (id) =>
  deleteRecordById('jadwal_pemupukan', id, 'ID jadwal pemupukan', 'Gagal menghapus jadwal pemupukan');
