import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  formatLuasHa,
  formatPupukBreakdown,
  getLocalTodayIso,
} from '../components/lahan/lahanHelpers';

/**
 * ==============================================================================
 * EXPORT HELPERS: SIM PUPUK
 * Utilitas untuk mengunduh laporan ke format Excel (.xlsx) dan Dokumen PDF (.pdf)
 * Sesuai spesifikasi tugas akhir SIM Kelompok 3
 * ==============================================================================
 */

const hasValue = (val) => val !== null && val !== undefined && val !== '';

const getNextSectionY = (doc, padding = 28) => {
  const prevEndY = doc.lastAutoTable?.finalY ?? 115;
  if (prevEndY + padding + 45 > 780) {
    doc.addPage();
    return 50;
  }
  return prevEndY + padding;
};

// 1. Ekspor Data Lengkap ke Excel (.xlsx) dengan 4 Sheet
export const exportToExcel = ({
  stok = [],
  riwayatBeli = [],
  riwayatPakai = [],
  rekapLahan = [],
}) => {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Stok Fisik Gudang
  const stokRows = stok.map((s, idx) => ({
    No: idx + 1,
    'Nama Pupuk': s.pupuk?.nama_pupuk || '-',
    Kandungan: s.pupuk?.kategori?.nama_unsur || '-',
    Kategori: s.pupuk?.kategori?.jenis || '-',
    'Status Subsidi': s.pupuk?.status_subsidi || '-',
    'Jumlah Stok Fisik': Number(s.jumlah_stok || 0),
    Satuan: s.satuan || s.pupuk?.satuan_standar || 'kg',
    'Ambang Batas Minimum': Number(s.stok_minimum || 0),
    'HPP Rata-rata (WAC)': Number(s.harga_rata_rata_per_kg || 0),
    'Status Stok': s.status_stok || 'Aman',
    'Lokasi Gudang': s.lokasi_gudang || 'Gudang Utama',
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(stokRows), 'Inventaris Gudang');

  // Sheet 2: Riwayat Transaksi Beli (Restock)
  const beliRows = riwayatBeli.map((b, idx) => ({
    No: idx + 1,
    'No Transaksi': b.no_transaksi,
    Tanggal: b.tanggal_beli,
    'Nama Pupuk': b.pupuk?.nama_lengkap || b.nama_pupuk_lengkap || '-',
    'Jumlah Input': Number(b.jumlah_kemasan || 0),
    Kemasan: b.satuan_kemasan || 'kg',
    'Total Fisik': Number(b.jumlah_kg || 0),
    Satuan: b.satuan_pupuk || b.pupuk?.satuan_standar || 'kg',
    'Harga Satuan (Rp)': Number(b.harga_per_kemasan || 0),
    'Total Biaya (Rp)': Number(b.total_harga || 0),
    Supplier: b.nama_supplier || b.supplier || '-',
    Catatan: b.catatan || '-',
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(beliRows), 'Riwayat Pembelian');

  // Sheet 3: Riwayat Pemakaian Lahan
  const pakaiRows = riwayatPakai.map((p, idx) => ({
    No: idx + 1,
    'No Pemakaian': p.no_pemakaian,
    Tanggal: p.tanggal_pemupukan,
    'Kode Blok': p.kode_blok || '-',
    'Lahan / Blok': p.nama_lahan || '-',
    'Luas (Ha)': hasValue(p.luas_lahan_ha) ? Number(p.luas_lahan_ha) : 'Non-lahan',
    'Komoditas Tanaman': p.jenis_tanaman || '-',
    'Status Periode': p.status_periode_tanam || '-',
    'Pupuk Digunakan': p.pupuk?.nama_lengkap || p.nama_pupuk_lengkap || '-',
    'Jumlah Pakai': Number(p.jumlah_pakai_kg || 0),
    Satuan: p.satuan_pupuk || p.pupuk?.satuan_standar || 'kg',
    'Biaya Satuan WAC (Rp)': Number(p.biaya_per_kg || 0),
    'Total Biaya (Rp)': Number(p.total_biaya || 0),
    'Rasio Biaya/Ha (Rp)': hasValue(p.biaya_per_ha) ? Number(p.biaya_per_ha) : 'Non-lahan',
    'Keterangan Lapangan': p.keterangan || '-',
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(pakaiRows), 'Riwayat Pemakaian');

  // Sheet 4: Rekapitulasi Analisis Efisiensi Lahan
  const rekapRows = rekapLahan.map((r, idx) => ({
    No: idx + 1,
    'Kode Blok': r.kode_blok || '-',
    'Nama Lahan': r.nama_lahan || '-',
    Komoditas: r.jenis_tanaman || '-',
    'Status Periode': r.status_periode_tanam || '-',
    'Tanggal Tanam': r.tanggal_tanam || '-',
    'Luas (Ha)': hasValue(r.luas_lahan_ha) ? Number(r.luas_lahan_ha) : 'Non-lahan',
    'Frekuensi Aplikasi': Number(r.total_pemupukan || 0),
    'Pupuk Padat (kg)': Number(r.total_pupuk_kg || 0),
    'Pupuk Cair (L)': Number(r.total_pupuk_liter || 0),
    'Total Biaya (Rp)': Number(r.total_biaya || 0),
    'Rata-Rata Biaya/Ha (Rp)': hasValue(r.rata_rata_biaya_per_ha)
      ? Number(r.rata_rata_biaya_per_ha)
      : 'Non-lahan',
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rekapRows), 'Analisis Efisiensi Lahan');

  XLSX.writeFile(wb, `Laporan_SIM_PupukLog_${getLocalTodayIso()}.xlsx`);
};

// 2. Ekspor Dokumen Laporan Formal ke PDF Siap Cetak
export const exportToPdf = ({
  stok = [],
  riwayatBeli = [],
  riwayatPakai = [],
  rekapLahan = [],
}) => {
  const doc = new jsPDF('p', 'pt', 'a4');
  const dateStr = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  // Kop Laporan Resmi
  doc.setFontSize(18);
  doc.setTextColor(21, 128, 61);
  doc.text('PupukLog — Sistem Informasi Manajemen Inventaris Pupuk', 40, 50);

  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text('Laporan Rekapitulasi Inventaris, Distribusi Lahan, & Efisiensi Biaya Pupuk', 40, 68);
  doc.text(`Dicetak pada: ${dateStr} | Otorisasi: ADMIN KEBUN`, 40, 82);

  doc.setLineWidth(1);
  doc.setDrawColor(226, 232, 240);
  doc.line(40, 95, 555, 95);

  let currentY = 115;

  // Bagian 1: Ringkasan Analisis Efisiensi Lahan (Rp / Ha)
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('1. Rekapitulasi Efisiensi Biaya per Hektar Lahan', 40, currentY);

  autoTable(doc, {
    startY: currentY + 8,
    head: [['No', 'Blok & Lahan', 'Tanaman (Status)', 'Luas', 'Total Pupuk', 'Total Biaya', 'Biaya / Ha']],
    body: rekapLahan.map((l, idx) => [
      idx + 1,
      `${l.kode_blok ? `${l.kode_blok} — ` : ''}${l.nama_lahan}`,
      `${l.jenis_tanaman} (${l.status_periode_tanam || 'Aktif'})`,
      formatLuasHa(l.luas_lahan_ha),
      formatPupukBreakdown(l),
      `Rp ${Number(l.total_biaya || 0).toLocaleString('id-ID')}`,
      hasValue(l.rata_rata_biaya_per_ha)
        ? `Rp ${Number(l.rata_rata_biaya_per_ha).toLocaleString('id-ID')}`
        : 'Non-lahan',
    ]),
    theme: 'grid',
    headStyles: { fillColor: [21, 128, 61], textColor: [255, 255, 255], fontSize: 8, fontStyle: 'bold' },
    styles: { fontSize: 8, cellPadding: 4 },
    margin: { left: 40, right: 40 },
  });

  // Bagian 2: Status Persediaan Fisik Gudang & Ambang Batas
  currentY = getNextSectionY(doc);
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('2. Status Persediaan Gudang & Peringatan Ambang Batas', 40, currentY);

  autoTable(doc, {
    startY: currentY + 8,
    head: [['No', 'Nama Pupuk', 'Kandungan', 'Subsidi', 'Stok Riil', 'Batas Min', 'Status']],
    body: stok.map((s, idx) => {
      const unit = s.satuan || s.pupuk?.satuan_standar || 'kg';
      return [
        idx + 1,
        s.pupuk?.nama_pupuk || '-',
        s.pupuk?.kategori?.nama_unsur || '-',
        s.pupuk?.status_subsidi || '-',
        `${Number(s.jumlah_stok || 0).toLocaleString('id-ID')} ${unit}`,
        `${Number(s.stok_minimum || 0).toLocaleString('id-ID')} ${unit}`,
        s.status_stok || 'Aman',
      ];
    }),
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontSize: 8, fontStyle: 'bold' },
    styles: { fontSize: 8, cellPadding: 4 },
    margin: { left: 40, right: 40 },
  });

  // Bagian 3: Riwayat Pembelian Pupuk
  currentY = getNextSectionY(doc);
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('3. Riwayat Pembelian Pupuk (Restock Masuk)', 40, currentY);

  autoTable(doc, {
    startY: currentY + 8,
    head: [['No', 'No Nota', 'Tanggal', 'Pupuk', 'Total Fisik', 'Total Biaya', 'Supplier']],
    body: riwayatBeli.map((b, idx) => {
      const unit = b.satuan_pupuk || b.pupuk?.satuan_standar || 'kg';
      return [
        idx + 1,
        b.no_transaksi || '-',
        b.tanggal_beli || '-',
        b.pupuk?.nama_lengkap || b.nama_pupuk_lengkap || '-',
        `${Number(b.jumlah_kg || 0).toLocaleString('id-ID')} ${unit}`,
        `Rp ${Number(b.total_harga || 0).toLocaleString('id-ID')}`,
        b.nama_supplier || b.supplier || '-',
      ];
    }),
    theme: 'grid',
    headStyles: { fillColor: [15, 118, 110], textColor: [255, 255, 255], fontSize: 8, fontStyle: 'bold' },
    styles: { fontSize: 8, cellPadding: 4 },
    margin: { left: 40, right: 40 },
  });

  // Bagian 4: Riwayat Pemakaian Pupuk di Lahan
  currentY = getNextSectionY(doc);
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('4. Riwayat Pemakaian Pupuk di Lahan', 40, currentY);

  autoTable(doc, {
    startY: currentY + 8,
    head: [['No', 'No Pakai', 'Tanggal', 'Blok & Tanaman', 'Pupuk', 'Jumlah', 'Biaya / Ha']],
    body: riwayatPakai.map((p, idx) => {
      const unit = p.satuan_pupuk || p.pupuk?.satuan_standar || 'kg';
      return [
        idx + 1,
        p.no_pemakaian || '-',
        p.tanggal_pemupukan || '-',
        `${p.kode_blok ? `${p.kode_blok} — ` : ''}${p.jenis_tanaman || '-'}`,
        p.pupuk?.nama_lengkap || p.nama_pupuk_lengkap || '-',
        `${Number(p.jumlah_pakai_kg || 0).toLocaleString('id-ID')} ${unit}`,
        hasValue(p.biaya_per_ha)
          ? `Rp ${Number(p.biaya_per_ha).toLocaleString('id-ID')}`
          : 'Non-lahan',
      ];
    }),
    theme: 'grid',
    headStyles: { fillColor: [51, 65, 85], textColor: [255, 255, 255], fontSize: 8, fontStyle: 'bold' },
    styles: { fontSize: 8, cellPadding: 4 },
    margin: { left: 40, right: 40 },
  });

  // Tanda Tangan Verifikasi di Halaman Bawah
  let finalY = (doc.lastAutoTable?.finalY ?? currentY) + 40;
  if (finalY > 740) {
    doc.addPage();
    finalY = 60;
  }
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('Disiapkan oleh:', 40, finalY);
  doc.text('Admin Inventaris Kebun', 40, finalY + 40);
  doc.text('Mengetahui & Menyetujui:', 380, finalY);
  doc.text('Manajer Pengelolaan Lahan Pertanian', 380, finalY + 40);

  doc.save(`Laporan_Resmi_SIM_PupukLog_${getLocalTodayIso()}.pdf`);
};
