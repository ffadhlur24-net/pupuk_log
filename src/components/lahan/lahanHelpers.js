/**
 * Mengembalikan tanggal hari ini dalam format YYYY-MM-DD sesuai zona waktu lokal.
 */
export const getLocalTodayIso = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const formatLuasHa = (luas) => {
  if (luas === null || luas === undefined || luas === '') return 'Non-lahan';
  const num = Number(luas);
  if (!Number.isFinite(num)) return 'Non-lahan';
  return `${num.toLocaleString('id-ID', { maximumFractionDigits: 4 })} Ha`;
};

export const formatTanggalId = (isoDate) => {
  if (!isoDate) return '-';
  const parts = String(isoDate).split('-');
  if (parts.length !== 3) return isoDate;
  const parsed = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export const formatPupukBreakdown = (item) => {
  if (!item) return '0 kg';
  const kg = Number(item.total_pupuk_kg ?? 0);
  const liter = Number(item.total_pupuk_liter ?? 0);
  const parts = [];
  if (kg > 0) parts.push(`${kg.toLocaleString('id-ID')} kg`);
  if (liter > 0) parts.push(`${liter.toLocaleString('id-ID')} L`);
  if (parts.length > 0) return parts.join(' + ');
  const fallback = Number(item.total_pupuk_terpakai_kg ?? 0);
  return `${fallback.toLocaleString('id-ID')} kg`;
};

export const formatRupiah = (val) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(val || 0);

export const KATEGORI_TANAMAN_OPTIONS = ['Tanaman Pangan', 'Hortikultura', 'Perkebunan'];
export const STATUS_PERIODE_OPTIONS = ['Aktif', 'Panen'];

/**
 * Menyaring catatan internal hasil migrasi database agar tidak tampil ke pengguna.
 */
export const sanitizePeriodeCatatan = (catatan) => {
  if (!catatan) return '';
  const trimmed = String(catatan).trim();
  if (!trimmed) return '';
  if (/pre-contract|contract\s*3nf|migrasi.*3nf|baris yatim/i.test(trimmed)) {
    return '';
  }
  return trimmed;
};

/**
 * Menghitung pasangan (lahan_id + tanaman_id) yang muncul lebih dari sekali
 * agar dropdown hanya menambahkan tanggal pembeda saat memang diperlukan.
 */
export const getDuplicatePeriodeKeys = (periodeList = []) => {
  const counts = new Map();
  for (const p of periodeList) {
    if (!p?.lahan_id || !p?.tanaman_id) continue;
    const key = `${p.lahan_id}:${p.tanaman_id}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const duplicates = new Set();
  for (const [key, count] of counts.entries()) {
    if (count > 1) duplicates.add(key);
  }
  return duplicates;
};

/**
 * Format label periode tanam yang ringkas dan natural untuk dropdown UI.
 */
export const formatPeriodeOptionLabel = (
  periode,
  { duplicateKeys = null, showStatusFlags = false } = {}
) => {
  if (!periode) return '-';
  const blok = periode.lahan?.kode_blok || '-';
  const tanaman = periode.tanaman?.nama_tanaman || '-';
  const luas = formatLuasHa(periode.lahan?.luas_lahan_ha);

  const extras = [];
  const isDuplicate =
    duplicateKeys instanceof Set &&
    periode.lahan_id &&
    periode.tanaman_id &&
    duplicateKeys.has(`${periode.lahan_id}:${periode.tanaman_id}`);

  if (isDuplicate && periode.tanggal_tanam) {
    extras.push(`Tanam ${formatTanggalId(periode.tanggal_tanam)}`);
  }

  const cleanCatatan = sanitizePeriodeCatatan(periode.catatan);
  if (cleanCatatan) {
    extras.push(cleanCatatan);
  }

  let label = `${blok} — ${tanaman} (${luas})`;
  if (showStatusFlags) {
    if (periode.status && periode.status !== 'Aktif') {
      label += ` [${periode.status}]`;
    }
    if (periode.lahan?.status_aktif === false) {
      label += ' [Blok Non-Aktif]';
    }
  }

  return extras.length > 0 ? `${label} • ${extras.join(' • ')}` : label;
};
