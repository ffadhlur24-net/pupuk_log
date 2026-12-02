import React, { useMemo, useState } from 'react';
import { Plus, Calendar, CheckCircle2, Save, X } from 'lucide-react';
import {
  createJadwalPemupukan,
  updateJadwalPemupukan,
  deleteJadwalPemupukan,
} from '../../services/pupukService';
import {
  formatTanggalId,
  formatPeriodeOptionLabel,
  getDuplicatePeriodeKeys,
  getLocalTodayIso,
} from './lahanHelpers';
import { TabSearchHeader, RowActionButtons } from './LahanSharedControls';

const STATUS_JADWAL_OPTIONS = ['Direncanakan', 'Selesai', 'Tertunda', 'Dibatalkan'];

const STATUS_BADGE_CLASS = {
  Direncanakan: 'bg-sky-100 text-sky-800 border-sky-200',
  Selesai: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Tertunda: 'bg-amber-100 text-amber-800 border-amber-200',
  Dibatalkan: 'bg-slate-100 text-slate-600 border-slate-200',
};

export default function JadwalPemupukanTab({
  jadwalList = [],
  katalog = [],
  periodeTanamList = [],
  onRefresh,
  onFeedback,
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [editingId, setEditingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState(() => ({
    periode_tanam_id: '',
    pupuk_id: '',
    tanggal_rencana: getLocalTodayIso(),
    target_dosis_kg: '',
    status: 'Direncanakan',
    catatan: '',
  }));

  const selectablePeriodes = useMemo(() => {
    const active = periodeTanamList.filter(
      (p) => p.status === 'Aktif' && p.lahan?.status_aktif === true
    );
    if (!editingId || !form.periode_tanam_id) return active;
    if (active.some((p) => p.id === form.periode_tanam_id)) return active;
    const current = periodeTanamList.find((p) => p.id === form.periode_tanam_id);
    return current ? [current, ...active] : active;
  }, [periodeTanamList, editingId, form.periode_tanam_id]);

  const duplicatePeriodeKeys = useMemo(
    () => getDuplicatePeriodeKeys(selectablePeriodes),
    [selectablePeriodes]
  );

  const selectedPupuk = useMemo(
    () => katalog.find((k) => k.id === form.pupuk_id) || null,
    [katalog, form.pupuk_id]
  );
  const formSatuan = selectedPupuk?.satuan_standar || 'kg';

  const filteredJadwal = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return jadwalList.filter((item) => {
      if (filterStatus !== 'ALL' && item.status !== filterStatus) return false;
      if (!q) return true;
      return (
        item.kode_blok?.toLowerCase().includes(q) ||
        item.nama_lahan?.toLowerCase().includes(q) ||
        item.jenis_tanaman?.toLowerCase().includes(q) ||
        item.nama_pupuk_lengkap?.toLowerCase().includes(q) ||
        item.catatan?.toLowerCase().includes(q)
      );
    });
  }, [jadwalList, filterStatus, searchTerm]);

  const resetForm = () => {
    setEditingId(null);
    setForm({
      periode_tanam_id: '',
      pupuk_id: '',
      tanggal_rencana: getLocalTodayIso(),
      target_dosis_kg: '',
      status: 'Direncanakan',
      catatan: '',
    });
  };

  const startEdit = (item) => {
    setConfirmDeleteId(null);
    setEditingId(item.id);
    setForm({
      periode_tanam_id: item.periode_tanam_id || '',
      pupuk_id: item.pupuk_id || '',
      tanggal_rencana: item.tanggal_rencana || getLocalTodayIso(),
      target_dosis_kg: item.target_dosis_kg ?? '',
      status: item.status || 'Direncanakan',
      catatan: item.catatan || '',
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    onFeedback(null);

    try {
      const payload = {
        periode_tanam_id: form.periode_tanam_id,
        pupuk_id: form.pupuk_id,
        tanggal_rencana: form.tanggal_rencana,
        target_dosis_kg: Number(form.target_dosis_kg),
        status: form.status,
        catatan: form.catatan,
      };
      if (editingId) {
        await updateJadwalPemupukan(editingId, payload);
        onFeedback({ type: 'success', message: 'Jadwal pemupukan berhasil diperbarui.' });
      } else {
        await createJadwalPemupukan(payload);
        onFeedback({ type: 'success', message: 'Jadwal pemupukan baru berhasil dibuat.' });
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      onFeedback({ type: 'error', message: err.message || 'Gagal menyimpan jadwal pemupukan.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickComplete = async (item) => {
    setSubmitting(true);
    onFeedback(null);
    try {
      await updateJadwalPemupukan(item.id, { status: 'Selesai' });
      onFeedback({
        type: 'success',
        message: `Jadwal pemupukan ${item.kode_blok} (${item.nama_pupuk_lengkap}) ditandai Selesai.`,
      });
      await onRefresh();
    } catch (err) {
      onFeedback({ type: 'error', message: err.message || 'Gagal memperbarui status jadwal.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    setSubmitting(true);
    onFeedback(null);
    try {
      await deleteJadwalPemupukan(id);
      onFeedback({ type: 'success', message: 'Jadwal pemupukan berhasil dihapus.' });
      setConfirmDeleteId(null);
      if (editingId === id) resetForm();
      await onRefresh();
    } catch (err) {
      onFeedback({ type: 'error', message: err.message || 'Gagal menghapus jadwal pemupukan.' });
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
              {editingId ? 'Edit Jadwal Pemupukan' : 'Buat Jadwal Pemupukan'}
            </h3>
            <p className="text-[11px] text-slate-500">
              Perencanaan dosis agronomi per periode tanam aktif.
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              aria-label="Batal edit jadwal"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div>
          <label htmlFor="jp-periode" className="block font-bold text-slate-700 mb-1">
            Periode Tanam / Blok *
          </label>
          <select
            id="jp-periode"
            value={form.periode_tanam_id}
            onChange={(e) => setForm((prev) => ({ ...prev, periode_tanam_id: e.target.value }))}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
            required
          >
            <option value="">-- Pilih Periode Tanam --</option>
            {selectablePeriodes.map((p) => (
              <option key={p.id} value={p.id}>
                {formatPeriodeOptionLabel(p, { duplicateKeys: duplicatePeriodeKeys })}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="jp-pupuk" className="block font-bold text-slate-700 mb-1">
            Pupuk yang Direncanakan *
          </label>
          <select
            id="jp-pupuk"
            value={form.pupuk_id}
            onChange={(e) => setForm((prev) => ({ ...prev, pupuk_id: e.target.value }))}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
            required
          >
            <option value="">-- Pilih Produk Pupuk --</option>
            {katalog.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama_lengkap} ({k.satuan_standar})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="jp-tanggal" className="block font-bold text-slate-700 mb-1">
              Tanggal Rencana *
            </label>
            <input
              id="jp-tanggal"
              type="date"
              value={form.tanggal_rencana}
              onChange={(e) => setForm((prev) => ({ ...prev, tanggal_rencana: e.target.value }))}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
              required
            />
          </div>

          <div>
            <label htmlFor="jp-dosis" className="block font-bold text-slate-700 mb-1">
              Target Dosis ({formSatuan}) *
            </label>
            <input
              id="jp-dosis"
              type="number"
              step="any"
              min="0.01"
              placeholder="Misal: 50"
              value={form.target_dosis_kg}
              onChange={(e) => setForm((prev) => ({ ...prev, target_dosis_kg: e.target.value }))}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-bold"
              required
            />
          </div>
        </div>

        {editingId && (
          <div>
            <label htmlFor="jp-status" className="block font-bold text-slate-700 mb-1">
              Status Jadwal *
            </label>
            <select
              id="jp-status"
              value={form.status}
              onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {STATUS_JADWAL_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label htmlFor="jp-catatan" className="block font-bold text-slate-700 mb-1">
            Catatan Agronomi
          </label>
          <textarea
            id="jp-catatan"
            rows={2}
            placeholder="Misal: Susulan fase generatif / vegetatif..."
            value={form.catatan}
            onChange={(e) => setForm((prev) => ({ ...prev, catatan: e.target.value }))}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting || selectablePeriodes.length === 0 || katalog.length === 0}
          className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {editingId ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{submitting ? 'Menyimpan...' : editingId ? 'Simpan Perubahan Jadwal' : 'Tambah Jadwal'}</span>
        </button>
      </form>

      <div className="lg:col-span-8 bg-white/70 backdrop-blur-xl border border-white/50 rounded-2xl shadow-sm overflow-hidden">
        <TabSearchHeader
          searchLabel="Cari jadwal pemupukan"
          searchPlaceholder="Cari blok, tanaman, pupuk, atau catatan..."
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          rightControls={
            <select
              aria-label="Filter status jadwal"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="ALL">Semua Status</option>
              {STATUS_JADWAL_OPTIONS.map((opt) => (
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
                <th className="py-3 px-4">Tanggal Rencana</th>
                <th className="py-3 px-4">Blok & Komoditas</th>
                <th className="py-3 px-4">Pupuk & Dosis</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredJadwal.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-10 text-center text-slate-400">
                    <Calendar className="w-6 h-6 mx-auto mb-2 opacity-50" />
                    Belum ada jadwal pemupukan sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredJadwal.map((item) => {
                  const unit = item.satuan_pupuk || 'kg';
                  const canComplete = item.status === 'Direncanakan' || item.status === 'Tertunda';
                  return (
                    <tr key={item.id} className="hover:bg-white/60 transition">
                      <td className="py-3 px-4 align-top whitespace-nowrap font-semibold text-slate-800">
                        {formatTanggalId(item.tanggal_rencana)}
                      </td>

                      <td className="py-3 px-4 align-top">
                        <p className="font-bold text-slate-900">
                          {item.kode_blok} — {item.jenis_tanaman}
                        </p>
                        <p className="text-[11px] text-slate-500">{item.nama_lahan}</p>
                        {item.catatan && (
                          <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">{item.catatan}</p>
                        )}
                      </td>

                      <td className="py-3 px-4 align-top">
                        <p className="font-semibold text-slate-800">{item.nama_pupuk_lengkap}</p>
                        <p className="text-[11px] font-bold text-emerald-700 mt-0.5">
                          Target: {Number(item.target_dosis_kg).toLocaleString('id-ID')} {unit}
                        </p>
                      </td>

                      <td className="py-3 px-4 align-top text-center">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            STATUS_BADGE_CLASS[item.status] || STATUS_BADGE_CLASS.Direncanakan
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>

                      <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                        <RowActionButtons
                          itemId={item.id}
                          itemLabel={`jadwal ${item.kode_blok}`}
                          confirmDeleteId={confirmDeleteId}
                          submitting={submitting}
                          onRequestDelete={setConfirmDeleteId}
                          onConfirmDelete={handleDelete}
                          onCancelDelete={() => setConfirmDeleteId(null)}
                          onEdit={() => startEdit(item)}
                          extraActions={
                            canComplete && (
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => handleQuickComplete(item)}
                                title="Tandai jadwal selesai"
                                className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold text-[11px] border border-emerald-200 inline-flex items-center gap-1"
                              >
                                <CheckCircle2 className="w-3 h-3" /> Selesai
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
  );
}
