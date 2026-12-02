import React, { useMemo, useState } from 'react';
import {
  Plus,
  CheckCircle2,
  Sprout,
  Layers,
  X,
  Save,
} from 'lucide-react';
import {
  createPeriodeTanam,
  panenPeriodeTanam,
  updatePeriodeTanam,
  deletePeriodeTanam,
} from '../../services/pupukService';
import {
  getLocalTodayIso,
  formatLuasHa,
  formatTanggalId,
  sanitizePeriodeCatatan,
  STATUS_PERIODE_OPTIONS,
} from './lahanHelpers';
import { TabSearchHeader, RowActionButtons } from './LahanSharedControls';

const EMPTY_FORM = {
  lahan_id: '',
  tanaman_id: '',
  tanggal_tanam: '',
  tanggal_panen: '',
  status: 'Aktif',
  catatan: '',
};

export default function PeriodeTanamTab({
  lahanList,
  tanamanList,
  periodeTanamList,
  onRefresh,
  onFeedback,
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(() => ({
    ...EMPTY_FORM,
    tanggal_tanam: getLocalTodayIso(),
  }));
  const [panenTarget, setPanenTarget] = useState(null);
  const [panenDate, setPanenDate] = useState(() => getLocalTodayIso());
  const [panenCatatan, setPanenCatatan] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const activeLahanList = useMemo(
    () => lahanList.filter((l) => l.status_aktif === true),
    [lahanList]
  );

  // Hitung batch aktif per blok untuk menandai dukungan multi-batch bersamaan (ADR-003)
  const activeCountByLahan = useMemo(() => {
    const counts = {};
    for (const p of periodeTanamList) {
      if (p.status === 'Aktif' && p.lahan_id) {
        counts[p.lahan_id] = (counts[p.lahan_id] || 0) + 1;
      }
    }
    return counts;
  }, [periodeTanamList]);

  const selectableLahan = useMemo(() => {
    if (!editingId || !form.lahan_id) return activeLahanList;
    const existsInActive = activeLahanList.some((l) => l.id === form.lahan_id);
    if (existsInActive) return activeLahanList;
    const current = lahanList.find((l) => l.id === form.lahan_id);
    return current ? [current, ...activeLahanList] : activeLahanList;
  }, [activeLahanList, lahanList, editingId, form.lahan_id]);

  const filteredList = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return periodeTanamList.filter((item) => {
      if (filterStatus !== 'ALL' && item.status !== filterStatus) return false;
      if (!q) return true;
      return (
        item.lahan?.kode_blok?.toLowerCase().includes(q) ||
        item.lahan?.nama_lahan?.toLowerCase().includes(q) ||
        item.tanaman?.nama_tanaman?.toLowerCase().includes(q) ||
        item.catatan?.toLowerCase().includes(q)
      );
    });
  }, [periodeTanamList, filterStatus, searchTerm]);

  const resetForm = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, tanggal_tanam: getLocalTodayIso() });
  };

  const startEdit = (item) => {
    setPanenTarget(null);
    setConfirmDeleteId(null);
    setEditingId(item.id);
    setForm({
      lahan_id: item.lahan_id || '',
      tanaman_id: item.tanaman_id || '',
      tanggal_tanam: item.tanggal_tanam || getLocalTodayIso(),
      tanggal_panen: item.tanggal_panen || '',
      status: item.status || 'Aktif',
      catatan: item.catatan || '',
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    onFeedback(null);

    try {
      if (editingId) {
        await updatePeriodeTanam(editingId, {
          lahan_id: form.lahan_id,
          tanaman_id: form.tanaman_id,
          tanggal_tanam: form.tanggal_tanam,
          status: form.status,
          tanggal_panen: form.status === 'Panen' ? form.tanggal_panen : null,
          catatan: form.catatan,
        });
        onFeedback({ type: 'success', message: 'Data periode tanam berhasil diperbarui.' });
      } else {
        await createPeriodeTanam({
          lahan_id: form.lahan_id,
          tanaman_id: form.tanaman_id,
          tanggal_tanam: form.tanggal_tanam,
          status: 'Aktif',
          catatan: form.catatan,
        });
        onFeedback({ type: 'success', message: 'Periode tanam baru berhasil dimulai.' });
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      onFeedback({ type: 'error', message: err.message || 'Gagal menyimpan periode tanam.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmPanen = async (e) => {
    e.preventDefault();
    if (!panenTarget) return;
    setSubmitting(true);
    onFeedback(null);

    try {
      const catatanArg = panenCatatan.trim() === (panenTarget.catatan || '').trim() ? undefined : panenCatatan;
      await panenPeriodeTanam(panenTarget.id, panenDate, catatanArg);
      onFeedback({
        type: 'success',
        message: `Panen pada ${panenTarget.lahan?.kode_blok || 'blok'} (${panenTarget.tanaman?.nama_tanaman || 'tanaman'}) berhasil dicatat.`,
      });
      setPanenTarget(null);
      await onRefresh();
    } catch (err) {
      onFeedback({ type: 'error', message: err.message || 'Gagal mencatat panen.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    setSubmitting(true);
    onFeedback(null);
    try {
      await deletePeriodeTanam(id);
      onFeedback({ type: 'success', message: 'Periode tanam berhasil dihapus.' });
      setConfirmDeleteId(null);
      if (editingId === id) resetForm();
      await onRefresh();
    } catch (err) {
      onFeedback({ type: 'error', message: err.message || 'Gagal menghapus periode tanam.' });
    } finally {
      setSubmitting(false);
    }
  };

  const selectedBlockActiveCount = form.lahan_id ? activeCountByLahan[form.lahan_id] || 0 : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Form Kiri: Mulai / Edit Periode Tanam */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-4 bg-white/70 backdrop-blur-md border border-white/50 rounded-2xl p-5 shadow-sm space-y-4 text-xs"
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-200/70">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {editingId ? 'Edit Periode Tanam' : 'Mulai Periode Tanam Baru'}
            </h3>
            <p className="text-[11px] text-slate-500">
              1 blok dapat memiliki lebih dari satu batch aktif sekaligus.
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              aria-label="Batal edit periode tanam"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div>
          <label htmlFor="pt-lahan" className="block font-bold text-slate-700 mb-1">
            Blok Lahan / Area *
          </label>
          <select
            id="pt-lahan"
            value={form.lahan_id}
            onChange={(e) => setForm((prev) => ({ ...prev, lahan_id: e.target.value }))}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
            required
          >
            <option value="">-- Pilih Blok Lahan --</option>
            {selectableLahan.map((l) => (
              <option key={l.id} value={l.id}>
                {l.kode_blok} — {l.nama_lahan} ({formatLuasHa(l.luas_lahan_ha)})
                {!l.status_aktif ? ' [Non-Aktif]' : ''}
              </option>
            ))}
          </select>
          {!editingId && selectedBlockActiveCount > 0 && (
            <p className="mt-1.5 text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 shrink-0" />
              Blok ini sudah punya {selectedBlockActiveCount} batch aktif. Tambahkan catatan pembeda agar mudah dipilih saat pemupukan.
            </p>
          )}
        </div>

        <div>
          <label htmlFor="pt-tanaman" className="block font-bold text-slate-700 mb-1">
            Komoditas Tanaman *
          </label>
          <select
            id="pt-tanaman"
            value={form.tanaman_id}
            onChange={(e) => setForm((prev) => ({ ...prev, tanaman_id: e.target.value }))}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
            required
          >
            <option value="">-- Pilih Komoditas --</option>
            {tanamanList.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nama_tanaman} ({t.kategori}
                {t.siklus_panen_hari ? ` • ~${t.siklus_panen_hari} hr` : ''})
              </option>
            ))}
          </select>
        </div>

        <div className={editingId ? 'grid grid-cols-2 gap-3' : ''}>
          <div>
            <label htmlFor="pt-tgl-tanam" className="block font-bold text-slate-700 mb-1">
              Tanggal Tanam *
            </label>
            <input
              id="pt-tgl-tanam"
              type="date"
              value={form.tanggal_tanam}
              onChange={(e) => setForm((prev) => ({ ...prev, tanggal_tanam: e.target.value }))}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
              required
            />
          </div>

          {editingId && (
            <div>
              <label htmlFor="pt-status" className="block font-bold text-slate-700 mb-1">
                Status Siklus *
              </label>
              <select
                id="pt-status"
                value={form.status}
                onChange={(e) => {
                  const nextStatus = e.target.value;
                  setForm((prev) => ({
                    ...prev,
                    status: nextStatus,
                    tanggal_panen:
                      nextStatus === 'Aktif' ? '' : prev.tanggal_panen || getLocalTodayIso(),
                  }));
                }}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {STATUS_PERIODE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {editingId && form.status === 'Panen' && (
          <div>
            <label htmlFor="pt-tgl-panen" className="block font-bold text-slate-700 mb-1">
              Tanggal Panen *
            </label>
            <input
              id="pt-tgl-panen"
              type="date"
              value={form.tanggal_panen}
              onChange={(e) => setForm((prev) => ({ ...prev, tanggal_panen: e.target.value }))}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
              required
            />
          </div>
        )}

        <div>
          <label htmlFor="pt-catatan" className="block font-bold text-slate-700 mb-1">
            Catatan Batch / Pembeda
          </label>
          <textarea
            id="pt-catatan"
            rows={2}
            placeholder="Contoh: Batch 2 Bedengan Timur, rotasi pasca panen kubis..."
            value={form.catatan}
            onChange={(e) => setForm((prev) => ({ ...prev, catatan: e.target.value }))}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting || selectableLahan.length === 0 || tanamanList.length === 0}
          className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {editingId ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>
            {submitting
              ? 'Menyimpan...'
              : editingId
                ? 'Simpan Perubahan Periode'
                : 'Mulai Periode Tanam'}
          </span>
        </button>
      </form>

      {/* Daftar Kanan: Siklus Aktif & Histori Panen */}
      <div className="lg:col-span-8 space-y-4">
        {panenTarget && (
          <form
            onSubmit={handleConfirmPanen}
            className="bg-amber-50/90 border border-amber-200 rounded-2xl p-4 shadow-sm space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-amber-900">
                Catat Panen: {panenTarget.lahan?.kode_blok} — {panenTarget.tanaman?.nama_tanaman}
              </h4>
              <button
                type="button"
                onClick={() => setPanenTarget(null)}
                className="p-1 text-amber-700 hover:text-amber-900"
                aria-label="Tutup form panen"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="panen-tgl" className="block font-bold text-amber-900 mb-1">
                  Tanggal Panen (min {formatTanggalId(panenTarget.tanggal_tanam)})
                </label>
                <input
                  id="panen-tgl"
                  type="date"
                  value={panenDate}
                  onChange={(e) => setPanenDate(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-amber-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                  required
                />
              </div>
              <div>
                <label htmlFor="panen-cat" className="block font-bold text-amber-900 mb-1">
                  Catatan Akhir / Hasil Panen
                </label>
                <input
                  id="panen-cat"
                  type="text"
                  value={panenCatatan}
                  onChange={(e) => setPanenCatatan(e.target.value)}
                  placeholder="Opsional..."
                  className="w-full px-3 py-2 bg-white border border-amber-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPanenTarget(null)}
                className="px-3 py-1.5 rounded-xl bg-white border border-amber-200 text-amber-800 font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Selesaikan & Tandai Panen
              </button>
            </div>
          </form>
        )}

        <div className="bg-white/70 backdrop-blur-xl border border-white/50 rounded-2xl shadow-sm overflow-hidden">
          <TabSearchHeader
            searchLabel="Cari periode tanam"
            searchPlaceholder="Cari blok, tanaman, atau catatan batch..."
            searchTerm={searchTerm}
            onSearchChange={setSearchTerm}
            rightControls={
              <div className="flex gap-1 bg-slate-100 p-1 rounded-xl shrink-0">
                {[
                  { key: 'ALL', label: 'Semua' },
                  { key: 'Aktif', label: 'Aktif' },
                  { key: 'Panen', label: 'Panen' },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setFilterStatus(opt.key)}
                    className={`px-3 py-1 rounded-lg text-[11px] font-bold transition ${
                      filterStatus === opt.key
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
                  <th className="py-3 px-4">Blok & Lahan</th>
                  <th className="py-3 px-4">Komoditas</th>
                  <th className="py-3 px-4">Periode</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredList.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="py-10 text-center text-slate-400">
                      <Sprout className="w-6 h-6 mx-auto mb-2 opacity-50" />
                      Belum ada data periode tanam sesuai filter.
                    </td>
                  </tr>
                ) : (
                  filteredList.map((item) => {
                    const multiCount = activeCountByLahan[item.lahan_id] || 0;
                    return (
                      <tr key={item.id} className="hover:bg-white/60 transition">
                        <td className="py-3 px-4 align-top">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-slate-900">
                              {item.lahan?.kode_blok || '-'}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">
                              {formatLuasHa(item.lahan?.luas_lahan_ha)}
                            </span>
                            {item.status === 'Aktif' && multiCount > 1 && (
                              <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px] font-bold">
                                Multi-Batch ({multiCount})
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {item.lahan?.nama_lahan || '-'}
                          </p>
                        </td>

                        <td className="py-3 px-4 align-top">
                          <p className="font-semibold text-slate-800">
                            {item.tanaman?.nama_tanaman || '-'}
                          </p>
                          {sanitizePeriodeCatatan(item.catatan) && (
                            <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                              {sanitizePeriodeCatatan(item.catatan)}
                            </p>
                          )}
                        </td>

                        <td className="py-3 px-4 align-top whitespace-nowrap text-[11px] text-slate-600">
                          <p>
                            Tanam: <strong className="text-slate-800">{formatTanggalId(item.tanggal_tanam)}</strong>
                          </p>
                          {item.tanggal_panen && (
                            <p className="mt-0.5">
                              Panen: <strong className="text-slate-800">{formatTanggalId(item.tanggal_panen)}</strong>
                            </p>
                          )}
                        </td>

                        <td className="py-3 px-4 align-top text-center">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                              item.status === 'Aktif'
                                ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                                : 'bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            {item.status}
                          </span>
                        </td>

                        <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                          <RowActionButtons
                            itemId={item.id}
                            itemLabel={`periode ${item.lahan?.kode_blok || ''}`}
                            confirmDeleteId={confirmDeleteId}
                            submitting={submitting}
                            onRequestDelete={setConfirmDeleteId}
                            onConfirmDelete={handleDelete}
                            onCancelDelete={() => setConfirmDeleteId(null)}
                            onEdit={() => startEdit(item)}
                            extraActions={
                              item.status === 'Aktif' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmDeleteId(null);
                                    setPanenTarget(item);
                                    setPanenDate(getLocalTodayIso());
                                    setPanenCatatan(item.catatan || '');
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold text-[11px] border border-emerald-200"
                                >
                                  Panen
                                </button>
                              )
                            }
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
