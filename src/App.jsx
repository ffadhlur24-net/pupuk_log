import React, { useState, useEffect, useRef } from 'react';
import { 
  getCatalogPupuk, 
  getKategoriList,
  getStokGudang, 
  getPupukTersedia,
  getRiwayatBeli, 
  getRiwayatPemakaian, 
  getRekapAnalisisLahan,
  getMasterLahan,
  getMasterTanaman,
  getPeriodeTanam,
  getMasterSupplier,
  getJadwalPemupukan
} from './services/pupukService';

// Komponen Antarmuka Hasil Konversi Desain Figma & Penyempurnaan Sistem
import Sidebar from './components/Sidebar';
import TopBar from './components/TopBar';
import DashboardView from './components/DashboardView';
import BeliPupukView from './components/BeliPupukView';
import PemakaianView from './components/PemakaianView';
import RiwayatBeliView from './components/RiwayatBeliView';
import RiwayatPakaiView from './components/RiwayatPakaiView';
import LaporanAnalisisView from './components/LaporanAnalisisView';
import ManajemenLahanView from './components/ManajemenLahanView';

import { RefreshCw, AlertTriangle } from 'lucide-react';

export default function App() {
  // Navigasi Menu Aktif (Sesuai Sidebar Figma)
  const [activeMenu, setActiveMenu] = useState('dashboard');
  
  // State Data Supabase Cloud
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [katalog, setKatalog] = useState([]);
  const [kategoriList, setKategoriList] = useState([]);
  const [stok, setStok] = useState([]);
  const [stokTersedia, setStokTersedia] = useState([]);
  const [riwayatBeli, setRiwayatBeli] = useState([]);
  const [riwayatPakai, setRiwayatPakai] = useState([]);
  const [rekapLahan, setRekapLahan] = useState([]);
  const [lahanList, setLahanList] = useState([]);
  const [tanamanList, setTanamanList] = useState([]);
  const [periodeTanamList, setPeriodeTanamList] = useState([]);
  const [supplierList, setSupplierList] = useState([]);
  const [jadwalList, setJadwalList] = useState([]);
  const loadRequestIdRef = useRef(0);

  // Fungsi Fetch Seluruh Data dari Supabase (Anti-Race & Parsial Tolerant)
  const runDatasetFetch = async (requestId) => {
    const datasetFetchers = [
      { label: 'Katalog Pupuk', run: getCatalogPupuk, apply: setKatalog },
      { label: 'Kategori Pupuk', run: getKategoriList, apply: setKategoriList },
      { label: 'Stok Gudang', run: getStokGudang, apply: setStok },
      { label: 'Stok Tersedia', run: getPupukTersedia, apply: setStokTersedia },
      { label: 'Riwayat Pembelian', run: getRiwayatBeli, apply: setRiwayatBeli },
      { label: 'Riwayat Pemakaian', run: getRiwayatPemakaian, apply: setRiwayatPakai },
      { label: 'Analisis Lahan', run: getRekapAnalisisLahan, apply: setRekapLahan },
      { label: 'Master Lahan', run: getMasterLahan, apply: setLahanList },
      { label: 'Master Tanaman', run: getMasterTanaman, apply: setTanamanList },
      { label: 'Periode Tanam', run: getPeriodeTanam, apply: setPeriodeTanamList },
      { label: 'Master Supplier', run: getMasterSupplier, apply: setSupplierList },
      { label: 'Jadwal Pemupukan', run: getJadwalPemupukan, apply: setJadwalList },
    ];

    try {
      const results = await Promise.allSettled(datasetFetchers.map((item) => item.run()));

      // Abaikan respons lama jika sudah ada pemanggilan refresh yang lebih baru
      if (requestId !== loadRequestIdRef.current) return;

      const failedMessages = [];
      results.forEach((result, idx) => {
        const { label, apply } = datasetFetchers[idx];
        if (result.status === 'fulfilled') {
          apply(result.value || []);
        } else {
          console.error(`Error load ${label}:`, result.reason);
          failedMessages.push(`${label}: ${result.reason?.message || 'Gagal memuat data'}`);
        }
      });

      if (failedMessages.length > 0) {
        setErrorMsg(
          `Sebagian data gagal dimuat (${failedMessages.length}/${datasetFetchers.length}): ${failedMessages.join(' | ')}`
        );
      }
    } finally {
      if (requestId === loadRequestIdRef.current) {
        setLoading(false);
      }
    }
  };

  const loadAllData = async () => {
    const requestId = ++loadRequestIdRef.current;
    setLoading(true);
    setErrorMsg('');
    await runDatasetFetch(requestId);
  };

  useEffect(() => {
    const requestId = ++loadRequestIdRef.current;
    void runDatasetFetch(requestId);
  }, []);

  // Filter Pupuk yang Berstatus Kritis / Habis (Untuk Alert Badge TopBar)
  const criticalItems = stok.filter(s => s.status_stok !== 'Aman');

  // Judul Dinamis TopBar (Sesuai Desain Figma: DASHBOARD PUPUK, BELI PUPUK, dll)
  const getPageTitle = () => {
    switch (activeMenu) {
      case 'dashboard': return 'DASHBOARD PUPUK';
      case 'beli': return 'BELI PUPUK (RESTOCK GUDANG)';
      case 'pemakaian': return 'PEMAKAIAN PUPUK DI LAHAN';
      case 'riwayat-beli': return 'RIWAYAT PEMBELIAN';
      case 'riwayat-pakai': return 'RIWAYAT PEMAKAIAN LAHAN';
      case 'laporan': return 'LAPORAN & ANALISIS EFISIENSI';
      case 'lahan': return 'MANAJEMEN BLOK & LAHAN';
      default: return 'PUPUKLOG';
    }
  };

  return (
    <div className="min-h-screen bg-slate-100/90 text-slate-800 flex overflow-x-hidden font-sans">
      {/* 1. SIDEBAR NAVIGASI LIQUID GLASS (260px) */}
      <Sidebar 
        activeMenu={activeMenu} 
        setActiveMenu={setActiveMenu} 
        criticalCount={criticalItems.length}
      />

      {/* 2. AREA KONTEN KANAN UTAMA */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation Bar */}
        <TopBar 
          title={getPageTitle()}
          criticalItems={criticalItems}
          onRefresh={loadAllData}
          loading={loading}
          onSelectMenu={setActiveMenu}
        />

        {/* Konten Halaman */}
        <main className="flex-1 p-6 md:p-8 max-w-7xl w-full mx-auto">
          {errorMsg && (
            <div className="mb-6 p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl text-xs flex items-center gap-3 shadow-sm">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {loading && !stok.length ? (
            <div className="bg-white/70 backdrop-blur-xl border border-white/50 rounded-2xl p-16 text-center shadow-sm">
              <RefreshCw className="w-8 h-8 animate-spin mx-auto text-emerald-600 mb-3" />
              <h3 className="font-bold text-slate-800 text-base">Menyinkronkan Data Cloud PupukLog...</h3>
              <p className="text-xs text-slate-500 mt-1">Mengambil data dari basis data PostgreSQL Supabase.</p>
            </div>
          ) : (
            <>
              {activeMenu === 'dashboard' && (
                <DashboardView 
                  stok={stok} 
                  jadwalList={jadwalList}
                  onRefresh={loadAllData}
                  onNavigate={setActiveMenu} 
                />
              )}

              {activeMenu === 'beli' && (
                <BeliPupukView 
                  katalog={katalog} 
                  kategoriList={kategoriList}
                  supplierList={supplierList}
                  onRefresh={loadAllData} 
                  onNavigate={setActiveMenu} 
                />
              )}

              {activeMenu === 'pemakaian' && (
                <PemakaianView 
                  stokTersedia={stokTersedia} 
                  periodeTanamList={periodeTanamList}
                  lahanList={lahanList}
                  tanamanList={tanamanList}
                  onRefresh={loadAllData} 
                  onNavigate={setActiveMenu} 
                />
              )}

              {activeMenu === 'riwayat-beli' && (
                <RiwayatBeliView 
                  riwayatBeli={riwayatBeli} 
                  supplierList={supplierList}
                  onRefresh={loadAllData} 
                  onNavigate={setActiveMenu} 
                />
              )}

              {activeMenu === 'riwayat-pakai' && (
                <RiwayatPakaiView 
                  riwayatPakai={riwayatPakai} 
                  periodeTanamList={periodeTanamList}
                  onRefresh={loadAllData} 
                  onNavigate={setActiveMenu} 
                />
              )}

              {activeMenu === 'laporan' && (
                <LaporanAnalisisView 
                  rekapLahan={rekapLahan} 
                  stok={stok} 
                  riwayatBeli={riwayatBeli} 
                  riwayatPakai={riwayatPakai} 
                  lahanList={lahanList}
                  tanamanList={tanamanList}
                  periodeTanamList={periodeTanamList}
                  jadwalList={jadwalList}
                />
              )}

              {activeMenu === 'lahan' && (
                <ManajemenLahanView
                  lahanList={lahanList}
                  tanamanList={tanamanList}
                  periodeTanamList={periodeTanamList}
                  jadwalList={jadwalList}
                  katalog={katalog}
                  onRefresh={loadAllData}
                  onNavigate={setActiveMenu}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
