import React, { useMemo, useState } from 'react';
import {
  Search,
  Sprout,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  MapPin,
} from 'lucide-react';
import { createPemakaianPupuk } from '../services/pupukService';
import {
  formatLuasHa,
  formatPeriodeOptionLabel,
  formatTanggalId,
  getDuplicatePeriodeKeys,
  getLocalTodayIso,
  sanitizePeriodeCatatan,
} from './lahan/lahanHelpers';

export default function PemakaianView({
  stokTersedia = [],
  periodeTanamList = [],
  onRefresh,
  onNavigate,
}) {
  const [selectedPupukId, setSelectedPupukId] = useState(null);
  const [selectedPeriodeId, setSelectedPeriodeId] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // Form State (tanggal lokal agar bebas bug UTC & warning react/purity)
  const [tanggalPakai, setTanggalPakai] = useState(() => getLocalTodayIso());
  const [jumlahPakai, setJumlahPakai] = useState('');
  const [keterangan, setKeterangan] = useState('');

  // Feedback State
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Sinkronisasi pupuk terpilih dengan stokTersedia terbaru (DBG-07)
  const selectedPupuk = useMemo(() => {
    if (stokTersedia.length === 0) return null;
    if (selectedPupukId) {
      const matched = stokTersedia.find(
        (item) => item.id === selectedPupukId || item.pupuk_id === selectedPupukId
      );
      if (matched) return matched;
    }
    return stokTersedia[0];
  }, [stokTersedia, selectedPupukId]);

  // Hanya tampilkan periode tanam Aktif pada blok lahan yang aktif (ADR-005)
  const activePeriodes = useMemo(
    () =>
      periodeTanamList.filter(
        (p) => p.status === 'Aktif' && p.lahan?.status_aktif === true
      ),
    [periodeTanamList]
  );

  const selectedPeriode = useMemo(() => {
    if (activePeriodes.length === 0) return null;
    if (selectedPeriodeId) {
      const matched = activePeriodes.find((p) => p.id === selectedPeriodeId);
      if (matched) return matched;
    }
    return activePeriodes[0];
  }, [activePeriodes, selectedPeriodeId]);

  const activePeriodeId = selectedPeriode?.id || '';
  const cleanSelectedCatatan = sanitizePeriodeCatatan(selectedPeriode?.catatan);
  const duplicatePeriodeKeys = useMemo(
    () => getDuplicatePeriodeKeys(activePeriodes),
    [activePeriodes]
  );

  // Satuan dinamis (DBG-08) & batas stok gudang
  const satuan = selectedPupuk?.satuan || selectedPupuk?.pupuk?.satuan_standar || 'kg';
  const stokMaksimal = Number(selectedPupuk?.jumlah_stok || 0);
  const qtyNumeric = Number(jumlahPakai || 0);
  const isStokKurang = qtyNumeric > stokMaksimal;

  // Estimasi Biaya Pemakaian & Biaya per Hektar (DBG-07: biaya 0 pada lahan berluas > 0 tetap Rp 0 / Ha)
  const hppPerUnit = Number(selectedPupuk?.harga_rata_rata_per_kg || 0);
  const estimasiBiaya = qtyNumeric * hppPerUnit;
  const luasHa = selectedPeriode?.lahan?.luas_lahan_ha;
  const hasLuasLahan = luasHa !== null && luasHa !== undefined && Number(luasHa) > 0;
  const biayaPerHa = hasLuasLahan ? estimasiBiaya / Number(luasHa) : null;

  // Filter List Stok Kiri
  const filteredStok = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return stokTersedia;
    return stokTersedia.filter(
      (item) =>
        item.pupuk?.nama_pupuk?.toLowerCase().includes(q) ||
        item.pupuk?.nama_lengkap?.toLowerCase().includes(q) ||
        item.pupuk?.status_subsidi?.toLowerCase().includes(q)
    );
  }, [stokTersedia, searchTerm]);

  const formatRupiah = (val) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val || 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const pupukId = selectedPupuk?.pupuk_id || selectedPupuk?.pupuk?.id;

    if (!selectedPupuk || !pupukId) {
      setFeedback({
        type: 'error',
        message: 'Silakan pilih pupuk yang valid dari persediaan di sebelah kiri.',
      });
      return;
    }
    if (!activePeriodeId) {
      setFeedback({
        type: 'error',
        message: 'Belum ada periode tanam aktif. Mulai periode tanam di menu Manajemen Lahan terlebih dahulu.',
      });
      return;
    }
    if (!jumlahPakai || qtyNumeric <= 0) {
      setFeedback({
        type: 'error',
        message: `Jumlah pemakaian harus lebih besar dari 0 ${satuan}!`,
      });
      return;
    }
    if (isStokKurang) {
      setFeedback({
        type: 'error',
        message: `Stok tidak mencukupi! Sisa stok ${selectedPupuk.pupuk?.nama_pupuk} di gudang hanya ${stokMaksimal.toLocaleString('id-ID')} ${satuan}.`,
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);

    try {
      await createPemakaianPupuk({
        pupuk_id: pupukId,
        periode_tanam_id: activePeriodeId,
        tanggal_pemupukan: tanggalPakai,
        jumlah_pakai_kg: qtyNumeric,
        keterangan: keterangan || null,
      });

      setFeedback({
        type: 'success',
        message: `Berhasil mencatat pemupukan di ${selectedPeriode.lahan?.kode_blok} (${selectedPeriode.tanaman?.nama_tanaman})! Stok gudang terpotong ${qtyNumeric.toLocaleString('id-ID')} ${satuan}.`,
      });

      setJumlahPakai('');
      setKeterangan('');
      await onRefresh();
    } catch (err) {
      console.error('Error catat pemakaian:', err);
      setFeedback({
        type: 'error',
        message: err.message || 'Gagal menyimpan data pemakaian ke Supabase.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white/60 backdrop-blur-md border border-slate-200/80 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-sm">
        <p className="text-xs text-slate-600">
          Catat pengeluaran pupuk berdasarkan <strong>Periode Tanam Aktif</strong> di blok lahan. Sistem memotong stok fisik gudang dan menghitung biaya efisiensi per hektar otomatis.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('riwayat-pakai')}
          className="text-xs font-bold text-emerald-700 hover:text-emerald-800 transition flex items-center gap-1 shrink-0"
        >
          Lihat Riwayat Pemakaian <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          className={`p-4 rounded-2xl text-xs font-medium flex items-center gap-3 border shadow-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* PANEL KIRI: PUPUK TERSEDIA DI GUDANG */}
        <div className="lg:col-span-5 bg-white/70 backdrop-blur-xl border border-white/50 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex justify-between items-center pb-2 border-b border-slate-100">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 tracking-tight">STOK TERSEDIA</h3>
              <p className="text-[11px] text-slate-400">Pilih pupuk yang ada di gudang untuk dipakai</p>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 bg-sky-100 text-sky-800 rounded-lg">
              {filteredStok.length} Jenis Tersedia
            </span>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              aria-label="Cari pupuk yang tersedia"
              placeholder="Cari pupuk yang tersedia..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-white/90 border border-slate-200 rounded-xl text-xs placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-inner"
            />
          </div>

          <div className="max-h-[500px] overflow-y-auto space-y-2.5 pr-1">
            {filteredStok.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs">
                Tidak ada stok pupuk yang tersedia di gudang.
              </div>
            ) : (
              filteredStok.map((item) => {
                const isSelected = selectedPupuk?.id === item.id;
                const itemSatuan = item.satuan || item.pupuk?.satuan_standar || 'kg';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedPupukId(item.id)}
                    className={`w-full text-left p-4 rounded-xl border transition-all relative ${
                      isSelected
                        ? 'bg-emerald-50/90 border-emerald-500 shadow-md ring-1 ring-emerald-500'
                        : 'bg-white/60 hover:bg-white border-slate-200/80 shadow-xs'
                    }`}
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <h4 className="font-extrabold text-sm text-slate-900">
                          {item.pupuk?.nama_pupuk}
                        </h4>
                        <p className="text-xs text-slate-500 font-medium">
                          Tersedia:{' '}
                          <strong className="text-slate-900 font-bold">
                            {Number(item.jumlah_stok).toLocaleString('id-ID')} {itemSatuan}
                          </strong>
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          item.pupuk?.status_subsidi === 'Subsidi'
                            ? 'bg-sky-100 text-sky-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {item.pupuk?.status_subsidi}
                      </span>
                    </div>

                    <div className="flex justify-between items-center mt-2.5 text-[11px] text-slate-500">
                      <span>
                        HPP WAC:{' '}
                        <strong className="font-mono text-slate-700">
                          {formatRupiah(item.harga_rata_rata_per_kg)}/{itemSatuan}
                        </strong>
                      </span>
                      {isSelected && (
                        <span className="text-emerald-700 font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Terpilih
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* PANEL KANAN: FORMULIR PEMAKAIAN LAHAN 3NF */}
        <div className="lg:col-span-7 bg-white/70 backdrop-blur-xl border border-white/50 rounded-2xl p-6 shadow-sm">
          <div className="pb-4 mb-5 border-b border-slate-100">
            <h3 className="text-lg font-bold text-slate-900">Formulir Pemakaian Pupuk di Lahan</h3>
            <p className="text-xs text-slate-500">
              Pilih blok & periode tanam aktif, lalu masukkan dosis pemakaian dan kondisi lapangan.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="p-3.5 bg-slate-900 text-white rounded-xl flex items-center justify-between shadow-sm">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Pupuk yang Digunakan
                </p>
                <p className="text-sm font-extrabold text-emerald-400">
                  {selectedPupuk?.pupuk?.nama_lengkap || 'Belum dipilih'}
                </p>
              </div>
              <div className="text-right text-xs">
                <p className="text-slate-400 text-[10px] uppercase font-bold">Stok Gudang</p>
                <p className="font-bold text-white">
                  {stokMaksimal.toLocaleString('id-ID')} {satuan}
                </p>
              </div>
            </div>

            {/* Dropdown 3NF Periode Tanam Aktif (ADR-001, ADR-003, ADR-005) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="pakai-periode" className="block text-xs font-bold text-slate-700">
                  Periode Tanam / Blok Lahan Aktif *
                </label>
                <button
                  type="button"
                  onClick={() => onNavigate('lahan')}
                  className="text-[11px] font-semibold text-emerald-700 hover:underline flex items-center gap-1"
                >
                  <MapPin className="w-3 h-3" /> Kelola Blok & Tanam
                </button>
              </div>

              {activePeriodes.length === 0 ? (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-3">
                  <span>Belum ada periode tanam berstatus Aktif pada blok aktif.</span>
                  <button
                    type="button"
                    onClick={() => onNavigate('lahan')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-bold shrink-0"
                  >
                    Buat Periode Tanam
                  </button>
                </div>
              ) : (
                <>
                  <select
                    id="pakai-periode"
                    value={activePeriodeId}
                    onChange={(e) => setSelectedPeriodeId(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white/90 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold"
                    required
                  >
                    {activePeriodes.map((p) => (
                      <option key={p.id} value={p.id}>
                        {formatPeriodeOptionLabel(p, { duplicateKeys: duplicatePeriodeKeys })}
                      </option>
                    ))}
                  </select>

                  {selectedPeriode && (
                    <div className="mt-2 p-3 rounded-xl bg-slate-50/90 border border-slate-200/80 text-[11px] text-slate-600 grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div>
                        <span className="text-slate-400 block">Lahan & Luas</span>
                        <strong className="text-slate-800">
                          {selectedPeriode.lahan?.nama_lahan} ({formatLuasHa(luasHa)})
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Komoditas</span>
                        <strong className="text-slate-800">
                          {selectedPeriode.tanaman?.nama_tanaman}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Mulai Tanam</span>
                        <strong className="text-slate-800">
                          {formatTanggalId(selectedPeriode.tanggal_tanam)}
                        </strong>
                      </div>
                      {cleanSelectedCatatan && (
                        <div className="sm:col-span-3 pt-1 border-t border-slate-200/60 text-slate-500">
                          Catatan batch: <span className="text-slate-700">{cleanSelectedCatatan}</span>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pakai-tanggal" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Tanggal Pemupukan *
                </label>
                <input
                  id="pakai-tanggal"
                  type="date"
                  value={tanggalPakai}
                  onChange={(e) => setTanggalPakai(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white/90 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  required
                />
              </div>

              <div>
                <label htmlFor="pakai-jumlah" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Jumlah Pupuk yang Dipakai ({satuan}) *
                </label>
                <input
                  id="pakai-jumlah"
                  type="number"
                  step="any"
                  min="0.01"
                  placeholder={`Maks: ${stokMaksimal} ${satuan}`}
                  value={jumlahPakai}
                  onChange={(e) => setJumlahPakai(e.target.value)}
                  className={`w-full px-3.5 py-2.5 bg-white/90 border rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none font-bold ${
                    isStokKurang
                      ? 'border-rose-500 focus:ring-2 focus:ring-rose-500 bg-rose-50/50'
                      : 'border-slate-200 focus:ring-2 focus:ring-emerald-500'
                  }`}
                  required
                />
                {isStokKurang && (
                  <p className="text-[11px] text-rose-600 font-bold mt-1 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> Melebihi stok gudang (
                    {stokMaksimal.toLocaleString('id-ID')} {satuan})!
                  </p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="pakai-keterangan" className="block text-xs font-bold text-slate-700 mb-1.5">
                Keterangan Lapangan & Kondisi Cuaca
              </label>
              <textarea
                id="pakai-keterangan"
                rows={3}
                placeholder="Tuliskan kondisi cuaca saat pemupukan (cerah/hujan), umur tanaman dalam HST/bulan, metode pemupukan (tabur/kocor), dan catatan penting lainnya..."
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white/90 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
              />
            </div>

            <div className="p-4 bg-emerald-50/80 border border-emerald-200 rounded-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                  Estimasi Biaya Pemakaian
                </p>
                <p className="text-xl font-extrabold text-slate-900 mt-0.5 font-mono">
                  {formatRupiah(estimasiBiaya)}
                </p>
                <p className="text-[10px] text-slate-500">
                  Dihitung otomatis dari HPP WAC @ {formatRupiah(hppPerUnit)}/{satuan}
                </p>
              </div>

              {biayaPerHa !== null ? (
                <div className="text-right">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                    Biaya per Hektar
                  </p>
                  <p className="text-lg font-extrabold text-emerald-700 font-mono">
                    {formatRupiah(biayaPerHa)}{' '}
                    <span className="text-xs font-normal text-slate-600">/ Ha</span>
                  </p>
                  <p className="text-[10px] text-slate-500">Luas: {formatLuasHa(luasHa)}</p>
                </div>
              ) : (
                <div className="text-right text-[11px] text-slate-400 italic">
                  Biaya/Ha tidak dihitung (non-lahan)
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting || isStokKurang || !selectedPupuk || !activePeriodeId}
              className="w-full py-3.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-sm font-bold shadow-md shadow-emerald-700/20 transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Sprout className="w-4 h-4" />
              <span>
                {submitting ? 'Memproses Pengeluaran Stok...' : 'Catat Pemakaian Pupuk di Lahan'}
              </span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
