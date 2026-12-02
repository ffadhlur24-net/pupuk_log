import React, { useMemo, useState } from 'react';
import { X, AlertTriangle, Save, Lock } from 'lucide-react';
import { updateTransaksiBeli, updatePemakaianPupuk } from '../services/pupukService';
import {
  formatPeriodeOptionLabel,
  getDuplicatePeriodeKeys,
  getLocalTodayIso,
} from './lahan/lahanHelpers';

function ModalEditForm({
  onClose,
  data,
  type,
  supplierList,
  periodeTanamList,
  onRefresh,
}) {
  const isBeli = type === 'beli';
  const satuanPemakaian = data.satuan_pupuk || data.pupuk?.satuan_standar || 'kg';

  const [tanggalTransaksi, setTanggalTransaksi] = useState(
    () => (isBeli ? data.tanggal_beli : data.tanggal_pemupukan) || getLocalTodayIso()
  );
  const [supplierId, setSupplierId] = useState(data.supplier_id || '');
  const [periodeTanamId, setPeriodeTanamId] = useState(data.periode_tanam_id || '');
  const [jumlah, setJumlah] = useState(
    isBeli ? (data.jumlah_kemasan ?? '') : (data.jumlah_pakai_kg ?? '')
  );
  const [harga, setHarga] = useState(isBeli ? (data.harga_per_kemasan ?? 0) : 0);
  const [catatan, setCatatan] = useState(isBeli ? (data.catatan || '') : (data.keterangan || ''));
  const [alasanKoreksi, setAlasanKoreksi] = useState('');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // ADR-005: izinkan koreksi riwayat meskipun periode sudah Panen atau blok tidak aktif
  const periodeOptions = useMemo(() => {
    if (isBeli) return [];
    const sorted = [...periodeTanamList].sort((a, b) => {
      const rankDiff = (a.status === 'Aktif' ? 0 : 1) - (b.status === 'Aktif' ? 0 : 1);
      if (rankDiff !== 0) return rankDiff;
      return String(b.tanggal_tanam || '').localeCompare(String(a.tanggal_tanam || ''));
    });

    if (data.periode_tanam_id && !sorted.some((p) => p.id === data.periode_tanam_id)) {
      sorted.unshift({
        id: data.periode_tanam_id,
        status: data.status_periode_tanam || 'Panen',
        tanggal_tanam: data.tanggal_tanam,
        lahan: {
          kode_blok: data.kode_blok || '-',
          nama_lahan: data.nama_lahan || '-',
          luas_lahan_ha: data.luas_lahan_ha,
          status_aktif: data.status_lahan_aktif ?? true,
        },
        tanaman: { nama_tanaman: data.jenis_tanaman || '-' },
      });
    }

    return sorted;
  }, [isBeli, periodeTanamList, data]);

  const duplicatePeriodeKeys = useMemo(
    () => getDuplicatePeriodeKeys(periodeOptions),
    [periodeOptions]
  );

  const handleSave = async (e) => {
    e.preventDefault();
    if (!alasanKoreksi.trim()) {
      setErrorMsg('Alasan perubahan/koreksi wajib diisi sebagai catatan audit internal!');
      return;
    }
    if (!tanggalTransaksi) {
      setErrorMsg('Tanggal transaksi wajib diisi!');
      return;
    }

    const numericQty = Number(jumlah);
    if (!Number.isFinite(numericQty) || numericQty <= 0) {
      setErrorMsg('Jumlah harus lebih besar dari 0!');
      return;
    }

    if (isBeli) {
      const numericHarga = Number(harga);
      if (!Number.isFinite(numericHarga) || numericHarga < 0) {
        setErrorMsg('Harga satuan tidak boleh bernilai negatif!');
        return;
      }
    } else if (!periodeTanamId) {
      setErrorMsg('Periode tanam / blok lahan wajib dipilih!');
      return;
    }

    setSaving(true);
    setErrorMsg('');

    try {
      if (isBeli) {
        await updateTransaksiBeli(
          data.id,
          {
            supplier_id: supplierId || null,
            tanggal_beli: tanggalTransaksi,
            jumlah_kemasan: numericQty,
            harga_per_kemasan: Number(harga),
            catatan,
          },
          alasanKoreksi
        );
      } else {
        // ADR-006: jangan kirim pupuk_id agar biaya/kg historis tetap terkunci
        await updatePemakaianPupuk(
          data.id,
          {
            periode_tanam_id: periodeTanamId,
            tanggal_pemupukan: tanggalTransaksi,
            jumlah_pakai_kg: numericQty,
            keterangan: catatan,
          },
          alasanKoreksi
        );
      }

      await onRefresh();
      onClose();
    } catch (err) {
      console.error('Error saat update transaksi:', err);
      setErrorMsg(err.message || 'Gagal menyimpan perubahan. Sistem database menolak pengeditan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-edit-title"
        className="bg-white/95 backdrop-blur-xl border border-white/80 rounded-2xl max-w-lg w-full p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto"
      >
        {/* Header Modal */}
        <div className="flex justify-between items-center pb-3 border-b border-slate-100">
          <div>
            <h3 id="modal-edit-title" className="font-extrabold text-base text-slate-900">
              Koreksi Riwayat {isBeli ? 'Pembelian' : 'Pemakaian Pupuk'}
            </h3>
            <p className="text-xs text-slate-500 font-mono mt-0.5">
              {isBeli ? data.no_transaksi : data.no_pemakaian} •{' '}
              {data.pupuk?.nama_lengkap || data.nama_pupuk_lengkap}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal koreksi"
            className="p-2 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4 mt-4 text-xs">
          {isBeli ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-tgl-beli" className="block font-bold text-slate-700 mb-1">
                    Tanggal Pembelian *
                  </label>
                  <input
                    id="edit-tgl-beli"
                    type="date"
                    value={tanggalTransaksi}
                    onChange={(e) => setTanggalTransaksi(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="edit-supplier" className="block font-bold text-slate-700 mb-1">
                    Supplier / Distributor
                  </label>
                  <select
                    id="edit-supplier"
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="">-- Tanpa Supplier --</option>
                    {supplierList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nama_supplier} {s.status_resmi ? '(Resmi)' : '(Non-Resmi)'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-qty-beli" className="block font-bold text-slate-700 mb-1">
                    Jumlah ({data.satuan_kemasan || 'kg'}) *
                  </label>
                  <input
                    id="edit-qty-beli"
                    type="number"
                    step="any"
                    min="0.01"
                    value={jumlah}
                    onChange={(e) => setJumlah(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-bold"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="edit-harga-beli" className="block font-bold text-slate-700 mb-1">
                    Harga Satuan (Rp) *
                  </label>
                  <input
                    id="edit-harga-beli"
                    type="number"
                    step="any"
                    min="0"
                    value={harga}
                    onChange={(e) => setHarga(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                    required
                  />
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              {/* ADR-006: Jenis Pupuk Terkunci */}
              <div className="p-3 bg-slate-100/90 border border-slate-200 rounded-xl flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Pupuk Terpakai
                  </p>
                  <p className="font-bold text-slate-900 mt-0.5">
                    {data.pupuk?.nama_lengkap || data.nama_pupuk_lengkap || '-'}
                  </p>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    Jenis pupuk dikunci agar biaya/unit historis tetap akurat.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold shrink-0">
                  <Lock className="w-3 h-3" /> Terkunci
                </span>
              </div>

              <div>
                <label htmlFor="edit-periode-tanam" className="block font-bold text-slate-700 mb-1">
                  Periode Tanam / Blok Lahan *
                </label>
                <select
                  id="edit-periode-tanam"
                  value={periodeTanamId}
                  onChange={(e) => setPeriodeTanamId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold"
                  required
                >
                  <option value="">-- Pilih Periode Tanam --</option>
                  {periodeOptions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {formatPeriodeOptionLabel(p, {
                        duplicateKeys: duplicatePeriodeKeys,
                        showStatusFlags: true,
                      })}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-tgl-pakai" className="block font-bold text-slate-700 mb-1">
                    Tanggal Pemupukan *
                  </label>
                  <input
                    id="edit-tgl-pakai"
                    type="date"
                    value={tanggalTransaksi}
                    onChange={(e) => setTanggalTransaksi(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="edit-qty-pakai" className="block font-bold text-slate-700 mb-1">
                    Jumlah Pemakaian ({satuanPemakaian}) *
                  </label>
                  <input
                    id="edit-qty-pakai"
                    type="number"
                    step="any"
                    min="0.01"
                    value={jumlah}
                    onChange={(e) => setJumlah(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-bold"
                    required
                  />
                </div>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="edit-catatan" className="block font-bold text-slate-700 mb-1">
              Catatan / Keterangan
            </label>
            <input
              id="edit-catatan"
              type="text"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl">
            <label htmlFor="edit-alasan" className="block font-bold text-amber-900 mb-1">
              Alasan Koreksi / Perubahan Data <span className="text-rose-600">* (Wajib)</span>
            </label>
            <textarea
              id="edit-alasan"
              rows={2}
              placeholder="Contoh: Salah input nota nomor 12, atau revisi periode tanam..."
              value={alasanKoreksi}
              onChange={(e) => setAlasanKoreksi(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none text-xs"
              required
            />
            <p className="text-[10px] text-amber-700 mt-1">
              Safety Guard Aktif: Database akan menolak jika perubahan menyebabkan stok gudang menjadi minus.
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold transition"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold transition flex items-center gap-1.5 shadow-sm disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Memvalidasi...' : 'Simpan Perubahan'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ModalEditTransaksi({
  isOpen,
  onClose,
  data,
  type,
  supplierList = [],
  periodeTanamList = [],
  onRefresh,
}) {
  if (!isOpen || !data) return null;

  return (
    <ModalEditForm
      key={`${type}-${data.id}`}
      onClose={onClose}
      data={data}
      type={type}
      supplierList={supplierList}
      periodeTanamList={periodeTanamList}
      onRefresh={onRefresh}
    />
  );
}
