import React, { useMemo } from 'react';
import {
  TrendingUp,
  Printer,
  FileSpreadsheet,
  MapPin,
  DollarSign,
  ArrowUpRight,
} from 'lucide-react';
import { exportToExcel, exportToPdf } from '../utils/exportHelpers';
import {
  formatLuasHa,
  formatPupukBreakdown,
  formatRupiah,
  formatTanggalId,
} from './lahan/lahanHelpers';

export default function LaporanAnalisisView({
  rekapLahan = [],
  stok = [],
  riwayatBeli = [],
  riwayatPakai = [],
}) {
  // DBG-04 & DBG-06 (ADR-005): hanya periode Aktif dengan luas > 0, deduplikasi per lahan_id
  const {
    totalBiayaAktif,
    totalLuasUnikAktif,
    uniqueBlokAktifCount,
    activeFieldBatchCount,
    rataRataBiayaPerHaNasional,
    biayaPerMeterPersegi,
    totalPadatKg,
    totalCairLiter,
  } = useMemo(() => {
    const activeFieldRows = rekapLahan.filter(
      (item) =>
        item.status_periode_tanam === 'Aktif' &&
        item.luas_lahan_ha !== null &&
        item.luas_lahan_ha !== undefined &&
        Number(item.luas_lahan_ha) > 0
    );

    const biayaAktif = activeFieldRows.reduce(
      (acc, curr) => acc + Number(curr.total_biaya || 0),
      0
    );

    const uniqueLahanLuas = new Map();
    for (const item of activeFieldRows) {
      const key = item.lahan_id || item.kode_blok;
      if (!uniqueLahanLuas.has(key)) {
        uniqueLahanLuas.set(key, Number(item.luas_lahan_ha));
      }
    }

    const luasUnik = Array.from(uniqueLahanLuas.values()).reduce((sum, ha) => sum + ha, 0);
    const rataHa = luasUnik > 0 ? Math.round(biayaAktif / luasUnik) : 0;

    return {
      totalBiayaAktif: biayaAktif,
      totalLuasUnikAktif: luasUnik,
      uniqueBlokAktifCount: uniqueLahanLuas.size,
      activeFieldBatchCount: activeFieldRows.length,
      rataRataBiayaPerHaNasional: rataHa,
      biayaPerMeterPersegi: Math.round(rataHa / 10000),
      totalPadatKg: rekapLahan.reduce((acc, curr) => acc + Number(curr.total_pupuk_kg || 0), 0),
      totalCairLiter: rekapLahan.reduce((acc, curr) => acc + Number(curr.total_pupuk_liter || 0), 0),
    };
  }, [rekapLahan]);

  const handleExportExcel = () => {
    exportToExcel({ stok, riwayatBeli, riwayatPakai, rekapLahan });
  };

  const handleExportPdf = () => {
    exportToPdf({ stok, riwayatBeli, riwayatPakai, rekapLahan });
  };

  return (
    <div className="space-y-6">
      {/* Bilah Header Laporan & Tombol Ekspor */}
      <div className="bg-white/60 backdrop-blur-md border border-slate-200/80 rounded-2xl p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-sm">
        <div>
          <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-700" /> Analisis Efisiensi Biaya & Laporan Manajerial
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Evaluasi perbandingan rasio biaya pemupukan terhadap luas lahan unik aktif serta unduh laporan cetak.
          </p>
        </div>

        <div className="flex items-center gap-2.5 w-full md:w-auto">
          <button
            type="button"
            onClick={handleExportExcel}
            className="flex-1 md:flex-initial px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-sm transition flex items-center justify-center gap-2"
            title="Unduh Laporan Lengkap Format Excel"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Ekspor Excel (.xlsx)</span>
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            className="flex-1 md:flex-initial px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold shadow-sm transition flex items-center justify-center gap-2"
            title="Cetak Dokumen Laporan Formal Format PDF"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak PDF</span>
          </button>
        </div>
      </div>

      {/* 2 WIDGET ANALISIS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* WIDGET 1: RASIO BIAYA VS LUAS LAHAN AKTIF */}
        <div className="lg:col-span-6 bg-white/70 backdrop-blur-xl border border-white/50 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-start">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  RASIO BIAYA VS LUAS LAHAN
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Rata-rata tertimbang periode tanam aktif (deduplikasi blok unik)
                </p>
              </div>
              <span className="p-3 bg-emerald-100/80 text-emerald-800 rounded-2xl">
                <DollarSign className="w-6 h-6" />
              </span>
            </div>

            <div className="mt-6 p-5 bg-gradient-to-br from-emerald-500/10 to-emerald-700/10 border border-emerald-500/30 rounded-2xl">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                PER HEKTAR (HA)
              </span>
              <h2 className="text-3xl md:text-4xl font-extrabold text-emerald-900 font-mono mt-1 tracking-tight">
                {formatRupiah(rataRataBiayaPerHaNasional)}
              </h2>
              <p className="text-xs text-slate-600 mt-2 flex items-center gap-1 font-medium">
                <ArrowUpRight className="w-4 h-4 text-emerald-700 shrink-0" />
                {totalLuasUnikAktif > 0 ? (
                  <span>
                    Total {formatRupiah(totalBiayaAktif)} pada {uniqueBlokAktifCount} blok unik (
                    {totalLuasUnikAktif.toLocaleString('id-ID', { maximumFractionDigits: 4 })} Ha,{' '}
                    {activeFieldBatchCount} batch aktif)
                  </span>
                ) : (
                  <span>Belum ada batch aktif di lahan berluas Ha</span>
                )}
              </p>
            </div>
          </div>

          <div className="mt-4 p-4 bg-white/60 border border-slate-200/80 rounded-xl flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                PER METER PERSEGI (M²)
              </p>
              <p className="text-xl font-bold text-slate-900 font-mono mt-0.5">
                {formatRupiah(biayaPerMeterPersegi)}{' '}
                <span className="text-xs font-normal text-slate-500">/ m²</span>
              </p>
            </div>
            <span className="text-xs text-slate-400 font-medium">Estimasi 1 Ha = 10.000 m²</span>
          </div>
        </div>

        {/* WIDGET 2: TREN PEMAKAIAN (KG & LITER TERPISAH) */}
        <div className="lg:col-span-6 bg-white/70 backdrop-blur-xl border border-white/50 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-start pb-3 border-b border-slate-100 gap-2">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  TREN PEMAKAIAN (KG & LITER)
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Total Padat: <strong className="text-slate-700">{totalPadatKg.toLocaleString('id-ID')} kg</strong> • Cair:{' '}
                  <strong className="text-sky-700">{totalCairLiter.toLocaleString('id-ID')} L</strong>
                </p>
              </div>
              <span className="p-3 bg-sky-100/80 text-sky-800 rounded-2xl shrink-0">
                <TrendingUp className="w-6 h-6" />
              </span>
            </div>

            <div className="mt-5 space-y-4 max-h-64 overflow-y-auto pr-1">
              {rekapLahan.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">
                  Belum ada data pemakaian per periode tanam untuk divisualisasikan.
                </p>
              ) : (
                rekapLahan.map((item) => {
                  const kg = Number(item.total_pupuk_kg ?? 0);
                  const liter = Number(item.total_pupuk_liter ?? 0);
                  const pctKg = totalPadatKg > 0 ? Math.round((kg / totalPadatKg) * 100) : 0;
                  const pctLiter = totalCairLiter > 0 ? Math.round((liter / totalCairLiter) * 100) : 0;
                  const rowKey = item.periode_tanam_id || `${item.lahan_id}-${item.tanggal_tanam}`;

                  return (
                    <div key={rowKey} className="space-y-1.5">
                      <div className="flex justify-between items-start gap-2 text-xs font-semibold">
                        <span className="text-slate-800 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>
                            {item.kode_blok ? `${item.kode_blok} — ` : ''}
                            {item.nama_lahan} ({item.jenis_tanaman})
                            {item.status_periode_tanam === 'Panen' && (
                              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]">
                                Panen
                              </span>
                            )}
                          </span>
                        </span>
                        <span className="font-mono text-slate-900 shrink-0">
                          {formatPupukBreakdown(item)}
                        </span>
                      </div>

                      {kg > 0 && (
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden" title={`Padat: ${pctKg}%`}>
                          <div
                            className="h-full bg-emerald-600 rounded-full transition-all duration-500"
                            style={{ width: `${pctKg}%` }}
                          />
                        </div>
                      )}
                      {liter > 0 && (
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden" title={`Cair: ${pctLiter}%`}>
                          <div
                            className="h-full bg-sky-500 rounded-full transition-all duration-500"
                            style={{ width: `${pctLiter}%` }}
                          />
                        </div>
                      )}
                      {kg === 0 && liter === 0 && (
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden" />
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between text-xs text-slate-500">
            <span>Total Aplikasi: {riwayatPakai.length} kali pemupukan</span>
            <span className="font-semibold text-emerald-700">Data Terintegrasi Cloud</span>
          </div>
        </div>
      </div>

      {/* TABEL REKAPITULASI DARI VIEW v_analisis_lahan */}
      <div className="bg-white/70 backdrop-blur-xl border border-white/50 rounded-2xl shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200/60 bg-white/40 flex justify-between items-center">
          <div>
            <h4 className="font-extrabold text-sm text-slate-900">
              Tabel Evaluasi Efisiensi per Periode & Blok Lahan
            </h4>
            <p className="text-xs text-slate-500">
              Dihitung otomatis oleh view PostgreSQL <code>v_analisis_lahan</code> di database Supabase.
            </p>
          </div>
          <span className="text-xs font-bold px-3 py-1 bg-emerald-100 text-emerald-800 rounded-xl">
            {rekapLahan.length} Periode Lahan
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-100/70 text-slate-600 uppercase text-[11px] font-bold tracking-wider border-b border-slate-200/60">
              <tr>
                <th className="py-3.5 px-6">BLOK LAHAN</th>
                <th className="py-3.5 px-4">KOMODITAS & PERIODE</th>
                <th className="py-3.5 px-4 text-center">FREKUENSI APLIKASI</th>
                <th className="py-3.5 px-4 text-right">LUAS LAHAN</th>
                <th className="py-3.5 px-4 text-right">TOTAL PUPUK (KG / L)</th>
                <th className="py-3.5 px-6 text-right">TOTAL BIAYA (RP)</th>
                <th className="py-3.5 px-6 text-right font-bold text-emerald-800">
                  RATA-RATA BIAYA / HA
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rekapLahan.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-400 text-xs">
                    Belum ada data pemupukan lahan untuk dianalisis.
                  </td>
                </tr>
              ) : (
                rekapLahan.map((item) => {
                  const rowKey = item.periode_tanam_id || `${item.lahan_id}-${item.tanggal_tanam}`;
                  const hasBiayaPerHa =
                    item.rata_rata_biaya_per_ha !== null && item.rata_rata_biaya_per_ha !== undefined;
                  return (
                    <tr key={rowKey} className="hover:bg-white/60 transition">
                      <td className="py-4 px-6 font-bold text-slate-900">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              item.status_periode_tanam === 'Aktif' ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                          />
                          <span>
                            {item.kode_blok ? `${item.kode_blok} — ` : ''}
                            {item.nama_lahan}
                          </span>
                        </div>
                      </td>

                      <td className="py-4 px-4 text-xs">
                        <p className="font-semibold text-slate-800">{item.jenis_tanaman}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Tanam {formatTanggalId(item.tanggal_tanam)} •{' '}
                          <span
                            className={
                              item.status_periode_tanam === 'Aktif'
                                ? 'text-emerald-700 font-semibold'
                                : 'text-slate-500'
                            }
                          >
                            {item.status_periode_tanam || 'Aktif'}
                          </span>
                        </p>
                      </td>

                      <td className="py-4 px-4 text-center">
                        <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                          {item.total_pemupukan}x pemupukan
                        </span>
                      </td>

                      <td className="py-4 px-4 text-right font-medium text-slate-700 text-xs">
                        {item.luas_lahan_ha !== null && item.luas_lahan_ha !== undefined ? (
                          formatLuasHa(item.luas_lahan_ha)
                        ) : (
                          <span className="text-slate-400 italic">Non-lahan</span>
                        )}
                      </td>

                      <td className="py-4 px-4 text-right font-extrabold text-slate-900 text-xs">
                        {formatPupukBreakdown(item)}
                      </td>

                      <td className="py-4 px-6 text-right font-mono font-bold text-slate-900 text-xs">
                        {formatRupiah(item.total_biaya)}
                      </td>

                      <td className="py-4 px-6 text-right font-mono font-extrabold text-emerald-800 text-sm">
                        {hasBiayaPerHa ? (
                          formatRupiah(item.rata_rata_biaya_per_ha)
                        ) : (
                          <span className="text-slate-400 font-normal italic text-xs">Non-lahan</span>
                        )}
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
