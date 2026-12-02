import React, { useMemo, useState } from 'react';
import { Plus, Sprout, Save, X } from 'lucide-react';
import {
  createMasterTanaman,
  updateMasterTanaman,
  deleteMasterTanaman,
} from '../../services/pupukService';
import { KATEGORI_TANAMAN_OPTIONS } from './lahanHelpers';
import { TabSearchHeader, RowActionButtons } from './LahanSharedControls';

const EMPTY_TANAMAN_FORM = {
  nama_tanaman: '',
  kategori: 'Tanaman Pangan',
  siklus_panen_hari: '',
  deskripsi: '',
};

export default function MasterTanamanTab({
  tanamanList,
  periodeTanamList,
  onRefresh,
  onFeedback,
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterKategori, setFilterKategori] = useState('ALL');
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_TANAMAN_FORM);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const activeCountByTanaman = useMemo(() => {
    const map = {};
    for (const p of periodeTanamList) {
      if (p.status === 'Aktif' && p.tanaman_id) {
        map[p.tanaman_id] = (map[p.tanaman_id] || 0) + 1;
      }
    }
    return map;
  }, [periodeTanamList]);

  const filteredTanaman = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return tanamanList.filter((item) => {
      if (filterKategori !== 'ALL' && item.kategori !== filterKategori) return false;
      if (!q) return true;
      return (
        item.nama_tanaman?.toLowerCase().includes(q) ||
        item.kategori?.toLowerCase().includes(q) ||
        item.deskripsi?.toLowerCase().includes(q)
      );
    });
  }, [tanamanList, filterKategori, searchTerm]);

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_TANAMAN_FORM);
  };

  const startEdit = (item) => {
    setConfirmDeleteId(null);
    setEditingId(item.id);
    setForm({
      nama_tanaman: item.nama_tanaman || '',
      kategori: item.kategori || 'Tanaman Pangan',
      siklus_panen_hari: item.siklus_panen_hari ?? '',
      deskripsi: item.deskripsi || '',
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    onFeedback(null);

    const payload = {
      nama_tanaman: form.nama_tanaman,
      kategori: form.kategori,
      siklus_panen_hari: form.siklus_panen_hari ? Number(form.siklus_panen_hari) : null,
      deskripsi: form.deskripsi,
    };

    try {
      if (editingId) {
        await updateMasterTanaman(editingId, payload);
        onFeedback({ type: 'success', message: `Komoditas ${form.nama_tanaman} berhasil diperbarui.` });
      } else {
        await createMasterTanaman(payload);
        onFeedback({ type: 'success', message: `Komoditas ${form.nama_tanaman} berhasil ditambahkan.` });
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      onFeedback({ type: 'error', message: err.message || 'Gagal menyimpan data komoditas.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    setSubmitting(true);
    onFeedback(null);
    try {
      await deleteMasterTanaman(id);
      onFeedback({ type: 'success', message: 'Data tanaman berhasil dihapus.' });
      setConfirmDeleteId(null);
      if (editingId === id) resetForm();
      await onRefresh();
    } catch (err) {
      onFeedback({ type: 'error', message: err.message || 'Gagal menghapus data tanaman.' });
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
              {editingId ? 'Edit Komoditas Tanaman' : 'Tambah Komoditas Baru'}
            </h3>
            <p className="text-[11px] text-slate-500">
              Standarisasi varietas tanaman untuk pemilihan periode tanam.
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              aria-label="Batal edit tanaman"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div>
          <label htmlFor="mt-nama" className="block font-bold text-slate-700 mb-1">
            Nama Tanaman / Varietas *
          </label>
          <input
            id="mt-nama"
            type="text"
            placeholder="Contoh: Padi Inpari 32, Bawang Merah"
            value={form.nama_tanaman}
            onChange={(e) => setForm((prev) => ({ ...prev, nama_tanaman: e.target.value }))}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold"
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="mt-kategori" className="block font-bold text-slate-700 mb-1">
              Kategori *
            </label>
            <select
              id="mt-kategori"
              value={form.kategori}
              onChange={(e) => setForm((prev) => ({ ...prev, kategori: e.target.value }))}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {KATEGORI_TANAMAN_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="mt-siklus" className="block font-bold text-slate-700 mb-1">
              Siklus Panen (Hari)
            </label>
            <input
              id="mt-siklus"
              type="number"
              min="1"
              step="1"
              placeholder="Contoh: 105"
              value={form.siklus_panen_hari}
              onChange={(e) => setForm((prev) => ({ ...prev, siklus_panen_hari: e.target.value }))}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        <div>
          <label htmlFor="mt-deskripsi" className="block font-bold text-slate-700 mb-1">
            Deskripsi / Catatan Agronomi
          </label>
          <textarea
            id="mt-deskripsi"
            rows={2}
            placeholder="Catatan karakteristik atau kebutuhan pemupukan..."
            value={form.deskripsi}
            onChange={(e) => setForm((prev) => ({ ...prev, deskripsi: e.target.value }))}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {editingId ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{submitting ? 'Menyimpan...' : editingId ? 'Simpan Perubahan Tanaman' : 'Tambah Komoditas'}</span>
        </button>
      </form>

      <div className="lg:col-span-8 bg-white/70 backdrop-blur-xl border border-white/50 rounded-2xl shadow-sm overflow-hidden">
        <TabSearchHeader
          searchLabel="Cari komoditas tanaman"
          searchPlaceholder="Cari nama tanaman atau deskripsi..."
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          rightControls={
            <select
              aria-label="Filter kategori tanaman"
              value={filterKategori}
              onChange={(e) => setFilterKategori(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="ALL">Semua Kategori</option>
              {KATEGORI_TANAMAN_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          }
        />

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100/70 text-slate-600 uppercase text-[11px] font-bold tracking-wider border-b border-slate-200/60">
              <tr>
                <th className="py-3 px-4">Komoditas & Deskripsi</th>
                <th className="py-3 px-4">Kategori</th>
                <th className="py-3 px-4 text-center">Siklus</th>
                <th className="py-3 px-4 text-center">Batch Aktif</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTanaman.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-10 text-center text-slate-400">
                    <Sprout className="w-6 h-6 mx-auto mb-2 opacity-50" />
                    Belum ada komoditas tanaman sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredTanaman.map((item) => (
                  <tr key={item.id} className="hover:bg-white/60 transition">
                    <td className="py-3 px-4 align-top">
                      <p className="font-bold text-slate-900">{item.nama_tanaman}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                        {item.deskripsi || '-'}
                      </p>
                    </td>
                    <td className="py-3 px-4 align-top">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-semibold">
                        {item.kategori}
                      </span>
                    </td>
                    <td className="py-3 px-4 align-top text-center text-slate-700 font-semibold">
                      {item.siklus_panen_hari ? `${item.siklus_panen_hari} hr` : '-'}
                    </td>
                    <td className="py-3 px-4 align-top text-center font-bold text-slate-700">
                      {activeCountByTanaman[item.id] || 0}
                    </td>
                    <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                      <RowActionButtons
                        itemId={item.id}
                        itemLabel={`tanaman ${item.nama_tanaman}`}
                        confirmDeleteId={confirmDeleteId}
                        submitting={submitting}
                        onRequestDelete={setConfirmDeleteId}
                        onConfirmDelete={handleDelete}
                        onCancelDelete={() => setConfirmDeleteId(null)}
                        onEdit={() => startEdit(item)}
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
