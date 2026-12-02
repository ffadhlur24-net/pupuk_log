import React, { useMemo, useState } from 'react';
import {
  Search,
  ShoppingCart,
  Plus,
  CheckCircle2,
  AlertCircle,
  Package,
  Building2,
  X,
} from 'lucide-react';
import { createTransaksiBeli, createMasterSupplier } from '../services/pupukService';
import ModalTambahPupuk from './ModalTambahPupuk';
import { formatRupiah, getLocalTodayIso } from './lahan/lahanHelpers';

const KEMASAN_PADAT_OPTIONS = [
  { value: 'kg', label: 'Kilogram (kg)', faktor: 1 },
  { value: 'sak (50kg)', label: 'Sak / Karung (50 kg)', faktor: 50 },
  { value: 'ton', label: 'Ton (1.000 kg)', faktor: 1000 },
];

const KEMASAN_CAIR_OPTIONS = [{ value: 'liter', label: 'Liter (Pupuk Cair)', faktor: 1 }];

export default function BeliPupukView({
  katalog = [],
  kategoriList = [],
  supplierList = [],
  onRefresh,
  onNavigate,
}) {
  const [selectedPupukId, setSelectedPupukId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterJenis, setFilterJenis] = useState('ALL');
  const [filterSubsidi, setFilterSubsidi] = useState('ALL');
  const [isModalTambahOpen, setIsModalTambahOpen] = useState(false);

  // Form State (tanggal lokal via lazy initializer agar bebas bug UTC & warning purity)
  const [tanggalBeli, setTanggalBeli] = useState(() => getLocalTodayIso());
  const [satuanKemasan, setSatuanKemasan] = useState('kg');
  const [jumlahKemasan, setJumlahKemasan] = useState('');
  const [hargaPerKemasan, setHargaPerKemasan] = useState('');
  const [stokMinBaru, setStokMinBaru] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [catatan, setCatatan] = useState('');

  // Quick-Add Supplier Inline State
  const [showQuickSupplier, setShowQuickSupplier] = useState(false);
  const [quickSupplierNama, setQuickSupplierNama] = useState('');
  const [quickSupplierKontak, setQuickSupplierKontak] = useState('');
  const [quickSupplierTelp, setQuickSupplierTelp] = useState('');
  const [quickSupplierResmi, setQuickSupplierResmi] = useState(true);
  const [savingSupplier, setSavingSupplier] = useState(false);

  // UI Feedback
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const selectedPupuk = useMemo(() => {
    if (katalog.length === 0) return null;
    if (selectedPupukId) {
      const matched = katalog.find((item) => item.id === selectedPupukId);
      if (matched) return matched;
    }
    return katalog[0];
  }, [katalog, selectedPupukId]);

  // Sinkronkan opsi kemasan & satuan dasar (DBG-08)
  const satuanDasar = selectedPupuk?.satuan_standar || 'kg';
  const kemasanOptions =
    satuanDasar === 'liter' ? KEMASAN_CAIR_OPTIONS : KEMASAN_PADAT_OPTIONS;
  const effectiveSatuanKemasan = kemasanOptions.some((opt) => opt.value === satuanKemasan)
    ? satuanKemasan
    : kemasanOptions[0].value;
  const faktor =
    kemasanOptions.find((opt) => opt.value === effectiveSatuanKemasan)?.faktor || 1;

  const totalFisik = Number(jumlahKemasan || 0) * faktor;
  const totalHarga = Number(jumlahKemasan || 0) * Number(hargaPerKemasan || 0);

  const filteredKatalog = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return katalog.filter((item) => {
      const matchesSearch =
        !q ||
        item.nama_pupuk?.toLowerCase().includes(q) ||
        item.nama_lengkap?.toLowerCase().includes(q) ||
        item.kategori?.nama_unsur?.toLowerCase().includes(q);
      const matchesJenis = filterJenis === 'ALL' || item.kategori?.jenis === filterJenis;
      const matchesSubsidi = filterSubsidi === 'ALL' || item.status_subsidi === filterSubsidi;
      return matchesSearch && matchesJenis && matchesSubsidi;
    });
  }, [katalog, searchTerm, filterJenis, filterSubsidi]);

  const handleCreatedPupuk = async (created) => {
    if (created?.id) setSelectedPupukId(created.id);
    setFeedback({
      type: 'success',
      message: `Varian pupuk "${created.nama_lengkap}" berhasil ditambahkan ke katalog & stok gudang.`,
    });
    await onRefresh();
  };

  const handleSaveQuickSupplier = async () => {
    if (!quickSupplierNama.trim()) {
      setFeedback({ type: 'error', message: 'Nama supplier baru wajib diisi.' });
      return;
    }

    setSavingSupplier(true);
    setFeedback(null);
    try {
      const created = await createMasterSupplier({
        nama_supplier: quickSupplierNama,
        kontak_person: quickSupplierKontak || null,
        no_telepon: quickSupplierTelp || null,
        status_resmi: quickSupplierResmi,
      });
      await onRefresh();
      if (created?.id) setSupplierId(created.id);
      setQuickSupplierNama('');
      setQuickSupplierKontak('');
      setQuickSupplierTelp('');
      setQuickSupplierResmi(true);
      setShowQuickSupplier(false);
      setFeedback({
        type: 'success',
        message: `Supplier "${created.nama_supplier}" berhasil ditambahkan dan langsung dipilih.`,
      });
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Gagal menambah supplier baru.' });
    } finally {
      setSavingSupplier(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedPupuk) {
      setFeedback({
        type: 'error',
        message: 'Silakan pilih pupuk dari katalog sebelah kiri terlebih dahulu!',
      });
      return;
    }
    if (!jumlahKemasan || Number(jumlahKemasan) <= 0) {
      setFeedback({ type: 'error', message: 'Jumlah pembelian harus lebih besar dari 0!' });
      return;
    }
    if (hargaPerKemasan === '' || Number(hargaPerKemasan) < 0) {
      setFeedback({ type: 'error', message: 'Harga satuan harus valid!' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);

    try {
      await createTransaksiBeli({
        pupuk_id: selectedPupuk.id,
        supplier_id: supplierId || null,
        tanggal_beli: tanggalBeli,
        jumlah_kemasan: Number(jumlahKemasan),
        satuan_kemasan: effectiveSatuanKemasan,
        faktor_pengali: faktor,
        harga_per_kemasan: Number(hargaPerKemasan),
        update_stok_minimum: stokMinBaru !== '' ? Number(stokMinBaru) : null,
        catatan: catatan || null,
      });

      setFeedback({
        type: 'success',
        message: `Berhasil mencatat restock! Stok ${selectedPupuk.nama_lengkap} bertambah ${totalFisik.toLocaleString('id-ID')} ${satuanDasar} dan HPP WAC telah diperbarui otomatis.`,
      });

      setJumlahKemasan('');
      setHargaPerKemasan('');
      setStokMinBaru('');
      setSupplierId('');
      setCatatan('');
      await onRefresh();
    } catch (err) {
      console.error('Error transaksi beli:', err);
      setFeedback({
        type: 'error',
        message: err.message || 'Gagal menyimpan transaksi pembelian ke Supabase.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white/60 backdrop-blur-md border border-slate-200/80 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-sm">
        <p className="text-xs text-slate-600">
          Pilih pupuk dari panel <strong>Katalog Pupuk</strong> di sisi kiri, lalu isi rincian kuantitas dan harga pada <strong>Formulir Pembelian</strong> di sisi kanan.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('riwayat-beli')}
          className="text-xs font-bold text-emerald-700 hover:text-emerald-800 transition shrink-0"
        >
          Lihat Riwayat Pembelian &rarr;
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
        {/* PANEL KIRI: KATALOG PUPUK */}
        <div className="lg:col-span-5 bg-white/70 backdrop-blur-xl border border-white/50 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex justify-between items-start gap-2 pb-2 border-b border-slate-100">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 tracking-tight">KATALOG PUPUK</h3>
              <p className="text-[11px] text-slate-400">
                Pilih pupuk untuk restock ({filteredKatalog.length} item)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsModalTambahOpen(true)}
              className="px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-[11px] font-bold transition flex items-center gap-1 shadow-xs shrink-0"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah Varian
            </button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              aria-label="Cari pupuk di katalog"
              placeholder="Cari pupuk atau unsur..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-white/90 border border-slate-200 rounded-xl text-xs placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-inner"
            />
          </div>

          <div className="space-y-2 pt-1">
            <div className="flex gap-1.5 overflow-x-auto text-[11px]">
              <span className="text-slate-400 text-[10px] uppercase font-bold py-1">Jenis:</span>
              {['ALL', 'Tunggal', 'Majemuk'].map((j) => (
                <button
                  key={j}
                  type="button"
                  onClick={() => setFilterJenis(j)}
                  className={`px-2.5 py-1 rounded-lg font-bold transition ${
                    filterJenis === j
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {j === 'ALL' ? 'Semua' : j}
                </button>
              ))}
            </div>

            <div className="flex gap-1.5 overflow-x-auto text-[11px]">
              <span className="text-slate-400 text-[10px] uppercase font-bold py-1">Status:</span>
              {['ALL', 'Subsidi', 'Non Subsidi'].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setFilterSubsidi(s)}
                  className={`px-2.5 py-1 rounded-lg font-bold transition ${
                    filterSubsidi === s
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {s === 'ALL' ? 'Semua' : s}
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-[520px] overflow-y-auto space-y-2.5 pr-1">
            {filteredKatalog.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs">
                Tidak ada varian pupuk yang cocok dengan filter.
              </div>
            ) : (
              filteredKatalog.map((item) => {
                const isSelected = selectedPupuk?.id === item.id;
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
                        <h4 className="font-extrabold text-sm text-slate-900">{item.nama_pupuk}</h4>
                        <p className="text-xs text-slate-600 font-medium">
                          Kandungan: {item.kategori?.nama_unsur} ({item.kategori?.kode_unsur})
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          item.status_subsidi === 'Subsidi'
                            ? 'bg-sky-100 text-sky-800 border border-sky-200'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {item.status_subsidi}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-400 mt-2 line-clamp-1">
                      Bentuk: {item.bentuk} • Satuan dasar: {item.satuan_standar}
                    </p>

                    {isSelected && (
                      <div className="absolute right-3 bottom-3 text-emerald-600 flex items-center gap-1 text-[11px] font-bold">
                        <CheckCircle2 className="w-4 h-4" /> Terpilih
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* PANEL KANAN: FORMULIR PEMBELIAN */}
        <div className="lg:col-span-7 bg-white/70 backdrop-blur-xl border border-white/50 rounded-2xl p-6 shadow-sm">
          <div className="pb-4 mb-5 border-b border-slate-100">
            <h3 className="text-lg font-bold text-slate-900">Formulir Rincian Pembelian</h3>
            <p className="text-xs text-slate-500">
              Mencatat stok masuk. Sistem otomatis mengonversi satuan dan menghitung Weighted Average Cost (WAC).
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="p-3.5 bg-emerald-50/70 border border-emerald-200/80 rounded-xl flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="p-2 bg-emerald-600 text-white rounded-lg">
                  <Package className="w-5 h-5" />
                </span>
                <div>
                  <p className="text-[11px] font-bold uppercase text-emerald-800 tracking-wider">
                    Pupuk yang Dipilih
                  </p>
                  <p className="text-sm font-extrabold text-slate-900">
                    {selectedPupuk?.nama_lengkap || 'Belum dipilih'}
                  </p>
                </div>
              </div>
              <span className="text-xs text-slate-500 font-medium">
                {selectedPupuk?.bentuk || '-'} ({satuanDasar})
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="beli-tanggal" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Tanggal Pembelian *
                </label>
                <input
                  id="beli-tanggal"
                  type="date"
                  value={tanggalBeli}
                  onChange={(e) => setTanggalBeli(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white/90 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  required
                />
              </div>

              <div>
                <label htmlFor="beli-stok-min" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Setting Stok Minimum ({satuanDasar})
                </label>
                <input
                  id="beli-stok-min"
                  type="number"
                  min="0"
                  step="any"
                  placeholder="Misal: 50 (Opsional)"
                  value={stokMinBaru}
                  onChange={(e) => setStokMinBaru(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white/90 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Batas minimum untuk memicu alert peringatan.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label htmlFor="beli-satuan" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Pilihan Satuan
                </label>
                <select
                  id="beli-satuan"
                  value={effectiveSatuanKemasan}
                  onChange={(e) => setSatuanKemasan(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white/90 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold"
                >
                  {kemasanOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="beli-qty" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Jumlah (Qty) *
                </label>
                <input
                  id="beli-qty"
                  type="number"
                  step="any"
                  min="0.01"
                  placeholder="Contoh: 10"
                  value={jumlahKemasan}
                  onChange={(e) => setJumlahKemasan(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white/90 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-bold"
                  required
                />
                {jumlahKemasan && effectiveSatuanKemasan !== satuanDasar && (
                  <p className="text-[11px] text-emerald-700 font-bold mt-1">
                    &approx; {totalFisik.toLocaleString('id-ID')} {satuanDasar} fisik
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="beli-harga" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Harga Persatuan (Rp) *
                </label>
                <input
                  id="beli-harga"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="Contoh: 115000"
                  value={hargaPerKemasan}
                  onChange={(e) => setHargaPerKemasan(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white/90 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                  required
                />
              </div>
            </div>

            {/* Dropdown Master Supplier (DBG-02) + Quick-Add Supplier */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="beli-supplier" className="block text-xs font-bold text-slate-700">
                    Supplier / Distributor (Opsional)
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowQuickSupplier((prev) => !prev)}
                    className="text-[11px] font-bold text-emerald-700 hover:underline flex items-center gap-1"
                  >
                    <Building2 className="w-3 h-3" />
                    {showQuickSupplier ? 'Tutup Form Supplier' : '+ Supplier Baru'}
                  </button>
                </div>
                <select
                  id="beli-supplier"
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white/90 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="">-- Pilih Supplier (Opsional) --</option>
                  {supplierList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nama_supplier} {s.status_resmi ? '(Resmi)' : '(Non-Resmi)'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="beli-catatan" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Catatan Pengadaan
                </label>
                <input
                  id="beli-catatan"
                  type="text"
                  placeholder="Misal: Alokasi RDKK Tahap II"
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white/90 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            {showQuickSupplier && (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-800">Tambah Supplier Baru (Quick-Add)</h4>
                  <button
                    type="button"
                    onClick={() => setShowQuickSupplier(false)}
                    aria-label="Tutup quick-add supplier"
                    className="p-1 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    aria-label="Nama supplier baru"
                    placeholder="Nama Supplier *"
                    value={quickSupplierNama}
                    onChange={(e) => setQuickSupplierNama(e.target.value)}
                    className="px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <input
                    type="text"
                    aria-label="Kontak person supplier"
                    placeholder="Kontak Person"
                    value={quickSupplierKontak}
                    onChange={(e) => setQuickSupplierKontak(e.target.value)}
                    className="px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <input
                    type="text"
                    aria-label="Nomor telepon supplier"
                    placeholder="No. Telepon"
                    value={quickSupplierTelp}
                    onChange={(e) => setQuickSupplierTelp(e.target.value)}
                    className="px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={quickSupplierResmi}
                      onChange={(e) => setQuickSupplierResmi(e.target.checked)}
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Distributor Resmi</span>
                  </label>
                  <button
                    type="button"
                    disabled={savingSupplier}
                    onClick={handleSaveQuickSupplier}
                    className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold disabled:opacity-50"
                  >
                    {savingSupplier ? 'Menyimpan...' : 'Simpan & Pilih Supplier'}
                  </button>
                </div>
              </div>
            )}

            <div className="p-4 bg-slate-900 text-white rounded-2xl flex items-center justify-between shadow-md">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Total Harga Pembelian
                </p>
                <p className="text-2xl font-extrabold text-emerald-400 mt-0.5 tracking-tight font-mono">
                  {formatRupiah(totalHarga)}
                </p>
              </div>
              <div className="text-right text-[11px] text-slate-400">
                <p>
                  {Number(jumlahKemasan || 0)} {effectiveSatuanKemasan}
                </p>
                <p>@ {formatRupiah(hargaPerKemasan)}</p>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !selectedPupuk}
              className="w-full py-3.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-sm font-bold shadow-md shadow-emerald-700/20 transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>{submitting ? 'Menyimpan ke Cloud Supabase...' : 'Simpan Transaksi Pembelian'}</span>
            </button>
          </form>
        </div>
      </div>

      <ModalTambahPupuk
        isOpen={isModalTambahOpen}
        onClose={() => setIsModalTambahOpen(false)}
        kategoriList={kategoriList}
        onCreated={handleCreatedPupuk}
      />
    </div>
  );
}
