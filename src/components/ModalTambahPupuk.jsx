import React, { useMemo, useState } from 'react';
import { X, AlertTriangle, Plus, PackagePlus } from 'lucide-react';
import { createMasterPupuk } from '../services/pupukService';

const BENTUK_OPTIONS = ['Butiran/Granul', 'Prill', 'Cair', 'Kristal/Bubuk'];

function ModalTambahPupukForm({ onClose, kategoriList, onCreated }) {
  const [jenis, setJenis] = useState('Tunggal');
  const [kategoriId, setKategoriId] = useState('');
  const [statusSubsidi, setStatusSubsidi] = useState('Non Subsidi');
  const [namaPupuk, setNamaPupuk] = useState('');
  const [bentuk, setBentuk] = useState('Butiran/Granul');
  const [satuanStandar, setSatuanStandar] = useState('kg');
  const [stokMinimum, setStokMinimum] = useState('10');
  const [lokasiGudang, setLokasiGudang] = useState('Gudang Utama');
  const [deskripsi, setDeskripsi] = useState('');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const filteredKategori = useMemo(
    () => kategoriList.filter((k) => k.jenis === jenis),
    [kategoriList, jenis]
  );

  const activeKategoriId = useMemo(() => {
    if (filteredKategori.some((k) => k.id === kategoriId)) return kategoriId;
    return filteredKategori[0]?.id || '';
  }, [filteredKategori, kategoriId]);

  const handleBentukChange = (nextBentuk) => {
    setBentuk(nextBentuk);
    if (nextBentuk === 'Cair') {
      setSatuanStandar('liter');
    } else if (satuanStandar === 'liter') {
      setSatuanStandar('kg');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!activeKategoriId) {
      setErrorMsg('Silakan pilih kandungan unsur hara terlebih dahulu.');
      return;
    }
    if (!namaPupuk.trim()) {
      setErrorMsg('Nama pupuk wajib diisi.');
      return;
    }

    setSaving(true);
    setErrorMsg('');
    try {
      const created = await createMasterPupuk({
        kategori_id: activeKategoriId,
        nama_pupuk: namaPupuk,
        status_subsidi: statusSubsidi,
        bentuk,
        satuan_standar: satuanStandar,
        stok_minimum: stokMinimum === '' ? 10 : Number(stokMinimum),
        lokasi_gudang: lokasiGudang,
        deskripsi,
      });
      await onCreated(created);
      onClose();
    } catch (err) {
      setErrorMsg(err.message || 'Gagal menambah varian pupuk baru.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-tambah-pupuk-title"
        className="bg-white/95 backdrop-blur-xl border border-white/80 rounded-2xl max-w-lg w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
      >
        <div className="flex justify-between items-center pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-emerald-100 text-emerald-700">
              <PackagePlus className="w-5 h-5" />
            </span>
            <div>
              <h3 id="modal-tambah-pupuk-title" className="font-extrabold text-base text-slate-900">
                Tambah Varian Pupuk Baru
              </h3>
              <p className="text-xs text-slate-500">
                Menambah katalog master sekaligus inisialisasi stok gudang awal (0).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal tambah pupuk"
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

        <form onSubmit={handleSubmit} className="space-y-4 mt-4 text-xs">
          {/* Jenis & Status Subsidi */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <span className="block font-bold text-slate-700 mb-1.5">Jenis Unsur Hara *</span>
              <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
                {['Tunggal', 'Majemuk'].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setJenis(opt)}
                    className={`py-1.5 rounded-lg font-bold transition ${
                      jenis === opt
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block font-bold text-slate-700 mb-1.5">Status Subsidi *</span>
              <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
                {['Non Subsidi', 'Subsidi'].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setStatusSubsidi(opt)}
                    className={`py-1.5 rounded-lg font-bold transition ${
                      statusSubsidi === opt
                        ? 'bg-emerald-700 text-white shadow-sm'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="tp-kategori" className="block font-bold text-slate-700 mb-1">
              Kandungan Unsur Hara *
            </label>
            <select
              id="tp-kategori"
              value={activeKategoriId}
              onChange={(e) => setKategoriId(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold"
              required
            >
              {filteredKategori.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.kode_unsur} — {k.nama_unsur}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tp-nama" className="block font-bold text-slate-700 mb-1">
              Nama Produk Pupuk *
            </label>
            <input
              id="tp-nama"
              type="text"
              placeholder="Contoh: NPK Phonska Plus 15-15-15 atau POC Hayati"
              value={namaPupuk}
              onChange={(e) => setNamaPupuk(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="tp-bentuk" className="block font-bold text-slate-700 mb-1">
                Bentuk Fisik *
              </label>
              <select
                id="tp-bentuk"
                value={bentuk}
                onChange={(e) => handleBentukChange(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {BENTUK_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="tp-satuan" className="block font-bold text-slate-700 mb-1">
                Satuan Standar Gudang *
              </label>
              <select
                id="tp-satuan"
                value={satuanStandar}
                onChange={(e) => setSatuanStandar(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold"
              >
                <option value="kg">Kilogram (kg)</option>
                <option value="liter">Liter (liter)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="tp-stok-min" className="block font-bold text-slate-700 mb-1">
                Batas Stok Minimum ({satuanStandar})
              </label>
              <input
                id="tp-stok-min"
                type="number"
                step="any"
                min="0"
                value={stokMinimum}
                onChange={(e) => setStokMinimum(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label htmlFor="tp-lokasi" className="block font-bold text-slate-700 mb-1">
                Lokasi Penyimpanan *
              </label>
              <input
                id="tp-lokasi"
                type="text"
                value={lokasiGudang}
                onChange={(e) => setLokasiGudang(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="tp-deskripsi" className="block font-bold text-slate-700 mb-1">
              Deskripsi / Kandungan Tambahan
            </label>
            <textarea
              id="tp-deskripsi"
              rows={2}
              placeholder="Opsional..."
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
            />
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
              <Plus className="w-4 h-4" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Varian Pupuk'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ModalTambahPupuk({
  isOpen,
  onClose,
  kategoriList = [],
  onCreated,
}) {
  if (!isOpen) return null;

  return (
    <ModalTambahPupukForm
      onClose={onClose}
      kategoriList={kategoriList}
      onCreated={onCreated}
    />
  );
}
