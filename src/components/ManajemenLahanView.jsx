import React, { useMemo, useState } from 'react';
import {
  MapPin,
  Sprout,
  Layers,
  Calendar,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  X,
} from 'lucide-react';
import PeriodeTanamTab from './lahan/PeriodeTanamTab';
import MasterLahanTab from './lahan/MasterLahanTab';
import MasterTanamanTab from './lahan/MasterTanamanTab';
import JadwalPemupukanTab from './lahan/JadwalPemupukanTab';

export default function ManajemenLahanView({
  lahanList = [],
  tanamanList = [],
  periodeTanamList = [],
  jadwalList = [],
  katalog = [],
  onRefresh,
  onNavigate,
}) {
  const [activeTab, setActiveTab] = useState('periode');
  const [feedback, setFeedback] = useState(null);

  const summary = useMemo(() => {
    const activeLahan = lahanList.filter((l) => l.status_aktif === true);
    const totalHa = activeLahan.reduce((acc, l) => acc + Number(l.luas_lahan_ha || 0), 0);
    const nonLahanCount = activeLahan.filter(
      (l) => l.luas_lahan_ha === null || l.luas_lahan_ha === undefined
    ).length;
    const activePeriode = periodeTanamList.filter((p) => p.status === 'Aktif');
    return {
      activeLahanCount: activeLahan.length,
      totalLahanCount: lahanList.length,
      totalHa,
      nonLahanCount,
      tanamanCount: tanamanList.length,
      activePeriodeCount: activePeriode.length,
      totalPeriodeCount: periodeTanamList.length,
    };
  }, [lahanList, tanamanList, periodeTanamList]);

  const tabs = [
    { id: 'periode', label: 'Periode Tanam', count: summary.activePeriodeCount, icon: Layers },
    { id: 'lahan', label: 'Blok & Lahan', count: summary.totalLahanCount, icon: MapPin },
    { id: 'tanaman', label: 'Komoditas Tanaman', count: summary.tanamanCount, icon: Sprout },
    {
      id: 'jadwal',
      label: 'Jadwal Pemupukan',
      count: jadwalList.filter((j) => j.status === 'Direncanakan' || j.status === 'Tertunda').length,
      icon: Calendar,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Banner Pengantar & Akses Cepat ke Pemakaian */}
      <div className="bg-white/60 backdrop-blur-md border border-slate-200/80 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
        <p className="text-xs text-slate-600">
          Kelola master <strong>Blok Lahan</strong> (termasuk area non-lahan/persemaian), <strong>Komoditas Tanaman</strong>, dan <strong>Periode Tanam</strong> (mendukung beberapa batch aktif paralel pada 1 blok).
        </p>
        <button
          type="button"
          onClick={() => onNavigate('pemakaian')}
          className="text-xs font-bold text-emerald-700 hover:text-emerald-800 transition flex items-center gap-1 shrink-0"
        >
          Catat Pemakaian Pupuk <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 3 Kartu KPI Ringkasan Master & Agronomi */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white/70 backdrop-blur-md border border-white/50 rounded-2xl p-5 shadow-sm">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Blok Lahan Aktif
              </p>
              <h3 className="text-3xl font-extrabold text-slate-900 mt-1.5">
                {summary.activeLahanCount}{' '}
                <span className="text-sm font-semibold text-slate-500">
                  / {summary.totalLahanCount} Blok
                </span>
              </h3>
            </div>
            <span className="p-2.5 bg-emerald-100/70 text-emerald-800 rounded-xl">
              <MapPin className="w-5 h-5" />
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-2.5">
            Total luas aktif:{' '}
            <strong className="text-slate-700">
              {summary.totalHa.toLocaleString('id-ID', { maximumFractionDigits: 4 })} Ha
            </strong>
            {summary.nonLahanCount > 0 ? ` • ${summary.nonLahanCount} non-lahan` : ''}
          </p>
        </div>

        <div className="bg-white/70 backdrop-blur-md border border-white/50 rounded-2xl p-5 shadow-sm">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Komoditas Terdaftar
              </p>
              <h3 className="text-3xl font-extrabold text-slate-900 mt-1.5">
                {summary.tanamanCount}{' '}
                <span className="text-sm font-semibold text-slate-500">Varietas</span>
              </h3>
            </div>
            <span className="p-2.5 bg-sky-100/70 text-sky-800 rounded-xl">
              <Sprout className="w-5 h-5" />
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-2.5">
            Pangan, Hortikultura & Perkebunan terstandarisasi
          </p>
        </div>

        <div className="bg-white/70 backdrop-blur-md border border-white/50 rounded-2xl p-5 shadow-sm">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Batch Tanam Aktif
              </p>
              <h3 className="text-3xl font-extrabold text-slate-900 mt-1.5">
                {summary.activePeriodeCount}{' '}
                <span className="text-sm font-semibold text-slate-500">
                  / {summary.totalPeriodeCount} Total
                </span>
              </h3>
            </div>
            <span className="p-2.5 bg-amber-100/70 text-amber-800 rounded-xl">
              <Layers className="w-5 h-5" />
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-2.5">
            Mendukung rotasi & multi-batch paralel per blok
          </p>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className={`p-3.5 rounded-2xl border text-xs flex items-center justify-between gap-3 shadow-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span className="font-medium">{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Tutup pesan status"
            className="p-1 rounded-lg hover:bg-black/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Navigasi Sub-Tab */}
      <div
        role="tablist"
        aria-label="Modul Manajemen Blok dan Lahan"
        className="inline-flex flex-wrap gap-1.5 bg-white/70 backdrop-blur-md border border-white/50 p-1.5 rounded-2xl shadow-sm"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={isSelected}
              onClick={() => {
                setFeedback(null);
                setActiveTab(tab.id);
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
                isSelected
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                  isSelected ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-700'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Konten Tab Aktif */}
      {activeTab === 'periode' && (
        <PeriodeTanamTab
          lahanList={lahanList}
          tanamanList={tanamanList}
          periodeTanamList={periodeTanamList}
          onRefresh={onRefresh}
          onFeedback={setFeedback}
        />
      )}

      {activeTab === 'lahan' && (
        <MasterLahanTab
          lahanList={lahanList}
          periodeTanamList={periodeTanamList}
          onRefresh={onRefresh}
          onFeedback={setFeedback}
        />
      )}

      {activeTab === 'tanaman' && (
        <MasterTanamanTab
          tanamanList={tanamanList}
          periodeTanamList={periodeTanamList}
          onRefresh={onRefresh}
          onFeedback={setFeedback}
        />
      )}

      {activeTab === 'jadwal' && (
        <JadwalPemupukanTab
          jadwalList={jadwalList}
          katalog={katalog}
          periodeTanamList={periodeTanamList}
          onRefresh={onRefresh}
          onFeedback={setFeedback}
        />
      )}
    </div>
  );
}
