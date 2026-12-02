import React, { useMemo, useState } from 'react';
import { Plus, MapPin, Power, Save, X } from 'lucide-react';
import {
  createMasterLahan,
  updateMasterLahan,
  toggleStatusLahan,
  deleteMasterLahan,
} from '../../services/pupukService';
import { formatLuasHa } from './lahanHelpers';
import { TabSearchHeader, RowActionButtons } from './LahanSharedControls';

const EMPTY_LAHAN_FORM = {
  kode_blok: '',
  nama_lahan: '',
  isNonLahan: false,
  luas_lahan_ha: '',
  lokasi: '',
  status_aktif: true,
};

export default function MasterLahanTab({
  lahanList,
  periodeTanamList,
  onRefresh,
  onFeedback,
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterAktif, setFilterAktif] = useState('ALL');
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_LAHAN_FORM);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const activeBatchCountByLahan = useMemo(() => {
    const map = {};
    for (const p of periodeTanamList) {
      if (p.status === 'Aktif' && p.lahan_id) {
        map[p.lahan_id] = (map[p.lahan_id] || 0) + 1;
      }
    }
    return map;
  }, [periodeTanamList]);

  const filteredLahan = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return lahanList.filter((item) => {
      if (filterAktif === 'AKTIF' && !item.status_aktif) return false;
      if (filterAktif === 'NONAKTIF' && item.status_aktif) return false;
      if (!q) return true;
      return (
        item.kode_blok?.toLowerCase().includes(q) ||
        item.nama_lahan?.toLowerCase().includes(q) ||
        item.lokasi?.toLowerCase().includes(q)
      );
    });
  }, [lahanList, filterAktif, searchTerm]);

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_LAHAN_FORM);
  };

  const startEdit = (item) => {
    setConfirmDeleteId(null);
    setEditingId(item.id);
    setForm({
      kode_blok: item.kode_blok || '',
      nama_lahan: item.nama_lahan || '',
      isNonLahan: item.luas_lahan_ha === null || item.luas_lahan_ha === undefined,
      luas_lahan_ha: item.luas_lahan_ha ?? '',
      lokasi: item.lokasi || '',
      status_aktif: item.status_aktif !== false,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.isNonLahan && (form.luas_lahan_ha === '' || Number(form.luas_lahan_ha) < 0.0001)) {
      onFeedback({
        type: 'error',
        message: 'Luas lahan (Ha) minimal 0.0001 Ha, atau centang Non-Lahan / Persemaian.',
      });
      return;
    }

    setSubmitting(true);
    onFeedback(null);
    const payload = {
      kode_blok: form.kode_blok,
      nama_lahan: form.nama_lahan,
      luas_lahan_ha: form.isNonLahan ? null : Number(form.luas_lahan_ha),
      lokasi: form.lokasi,
      status_aktif: form.status_aktif,
    };

    try {
      if (editingId) {
        await updateMasterLahan(editingId, payload);
        onFeedback({ type: 'success', message: `Data blok ${form.kode_blok} berhasil diperbarui.` });
      } else {
        await createMasterLahan(payload);
        onFeedback({ type: 'success', message: `Blok ${form.kode_blok} berhasil ditambahkan.` });
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      onFeedback({ type: 'error', message: err.message || 'Gagal menyimpan data blok lahan.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (item) => {
    setSubmitting(true);
    onFeedback(null);
    try {
      await toggleStatusLahan(item.id, !item.status_aktif);
      onFeedback({
        type: 'success',
        message: `Blok ${item.kode_blok} kini berstatus ${!item.status_aktif ? 'Aktif' : 'Non-Aktif'}.`,
      });
      await onRefresh();
    } catch (err) {
      onFeedback({ type: 'error', message: err.message || 'Gagal mengubah status blok lahan.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    setSubmitting(true);
    onFeedback(null);
    try {
      await deleteMasterLahan(id);
      onFeedback({ type: 'success', message: 'Blok lahan berhasil dihapus.' });
      setConfirmDeleteId(null);
      if (editingId === id) resetForm();
      await onRefresh();
    } catch (err) {
      onFeedback({ type: 'error', message: err.message || 'Gagal menghapus blok lahan.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-4 bg-white/70 backdrop-blur-md border border-white/50 rounded-2xl p-5 shadow-sm space-y-4 text-xs"
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-200/70">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {editingId ? 'Edit Blok Lahan' : 'Tambah Blok Lahan Baru'}
            </h3>
            <p className="text-[11px] text-slate-500">
              Mendukung lahan hamparan (Ha) maupun area non-lahan / persemaian.
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              aria-label="Batal edit blok lahan"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div>
          <label htmlFor="ml-kode" className="block font-bold text-slate-700 mb-1">
            Kode Blok *
          </label>
          <input
            id="ml-kode"
            type="text"
            placeholder="Contoh: BLOK-D atau SEMAI-2"
            value={form.kode_blok}
            onChange={(e) => setForm((prev) => ({ ...prev, kode_blok: e.target.value }))}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold"
            required
          />
        </div>

        <div>
          <label htmlFor="ml-nama" className="block font-bold text-slate-700 mb-1">
            Nama Lahan / Area *
          </label>
          <input
            id="ml-nama"
            type="text"
            placeholder="Contoh: Blok D - Sawah Selatan"
            value={form.nama_lahan}
            onChange={(e) => setForm((prev) => ({ ...prev, nama_lahan: e.target.value }))}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
            required
          />
        </div>

        <div className="p-3 bg-slate-50/80 border border-slate-200/80 rounded-xl space-y-2.5">
          <label className="flex items-center gap-2 font-semibold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isNonLahan}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  isNonLahan: e.target.checked,
                  luas_lahan_ha: e.target.checked ? '' : prev.luas_lahan_ha,
                }))
              }
              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span>Non-Lahan / Persemaian / Polybag (tanpa luas Ha)</span>
          </label>

          <div>
            <label htmlFor="ml-luas" className="block font-bold text-slate-700 mb-1">
              Luas Lahan (Ha) {!form.isNonLahan && '*'}
            </label>
            <input
              id="ml-luas"
              type="number"
              step="0.0001"
              min="0.0001"
              disabled={form.isNonLahan}
              placeholder={form.isNonLahan ? 'Dikunci NULL (Non-lahan)' : 'Minimal 0.0001 Ha'}
              value={form.luas_lahan_ha}
              onChange={(e) => setForm((prev) => ({ ...prev, luas_lahan_ha: e.target.value }))}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:bg-slate-100 disabled:text-slate-400"
              required={!form.isNonLahan}
            />
          </div>
        </div>

        <div>
          <label htmlFor="ml-lokasi" className="block font-bold text-slate-700 mb-1">
            Lokasi / Keterangan Area
          </label>
          <input
            id="ml-lokasi"
            type="text"
            placeholder="Contoh: Sektor Utara - Irigasi Teknis"
            value={form.lokasi}
            onChange={(e) => setForm((prev) => ({ ...prev, lokasi: e.target.value }))}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={form.status_aktif}
            onChange={(e) => setForm((prev) => ({ ...prev, status_aktif: e.target.checked }))}
            className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
          />
          <span>Status Blok Aktif</span>
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {editingId ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{submitting ? 'Menyimpan...' : editingId ? 'Simpan Perubahan Blok' : 'Tambah Blok Lahan'}</span>
        </button>
      </form>

      <div className="lg:col-span-8 bg-white/70 backdrop-blur-xl border border-white/50 rounded-2xl shadow-sm overflow-hidden">
        <TabSearchHeader
          searchLabel="Cari blok lahan"
          searchPlaceholder="Cari kode blok, nama lahan, atau lokasi..."
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          rightControls={
            <div className="flex gap-1 bg-slate-100 p-1 rounded-xl shrink-0">
              {[
                { key: 'ALL', label: 'Semua' },
                { key: 'AKTIF', label: 'Aktif' },
                { key: 'NONAKTIF', label: 'Non-Aktif' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setFilterAktif(opt.key)}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold transition ${
                    filterAktif === opt.key
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          }
        />

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100/70 text-slate-600 uppercase text-[11px] font-bold tracking-wider border-b border-slate-200/60">
              <tr>
                <th className="py-3 px-4">Blok & Lokasi</th>
                <th className="py-3 px-4">Luas Lahan</th>
                <th className="py-3 px-4 text-center">Batch Aktif</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLahan.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-10 text-center text-slate-400">
                    <MapPin className="w-6 h-6 mx-auto mb-2 opacity-50" />
                    Belum ada blok lahan sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredLahan.map((item) => (
                  <tr key={item.id} className="hover:bg-white/60 transition">
                    <td className="py-3 px-4 align-top">
                      <p className="font-bold text-slate-900">
                        {item.kode_blok} — <span className="font-semibold">{item.nama_lahan}</span>
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{item.lokasi || '-'}</p>
                    </td>
                    <td className="py-3 px-4 align-top">
                      {item.luas_lahan_ha === null || item.luas_lahan_ha === undefined ? (
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold text-[11px]">
                          Non-lahan
                        </span>
                      ) : (
                        <span className="font-semibold text-slate-800">
                          {formatLuasHa(item.luas_lahan_ha)}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 align-top text-center font-bold text-slate-700">
                      {activeBatchCountByLahan[item.id] || 0}
                    </td>
                    <td className="py-3 px-4 align-top text-center">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          item.status_aktif
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {item.status_aktif ? 'Aktif' : 'Non-Aktif'}
                      </span>
                    </td>
                    <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                      <RowActionButtons
                        itemId={item.id}
                        itemLabel={`blok ${item.kode_blok}`}
                        confirmDeleteId={confirmDeleteId}
                        submitting={submitting}
                        onRequestDelete={setConfirmDeleteId}
                        onConfirmDelete={handleDelete}
                        onCancelDelete={() => setConfirmDeleteId(null)}
                        onEdit={() => startEdit(item)}
                        extraActions={
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => handleToggleStatus(item)}
                            title={item.status_aktif ? 'Nonaktifkan blok' : 'Aktifkan blok'}
                            aria-label={`Ubah status ${item.kode_blok}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50"
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                        }
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
