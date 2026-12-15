'use client';

import { useState, useEffect, useCallback } from 'react';
import { collection, addDoc, getDocs, query, where, getDoc, doc } from 'firebase/firestore';
import { db } from './firebaseConfig';
import Link from 'next/link';
import Lottie from 'lottie-react';
import successAnimation from '../public/success-animation.json';
import {
  DAY_NAMES,
  TIME_OPTIONS,
  formatDateId,
  formatLocalDateKey,
  getMonthName,
  hasTimeConflict,
  isWeekendDate,
} from './utils/date';

const INITIAL_FORM = {
  nama: '',
  bidang: '',
  tanggal: '',
  jamMulai: '',
  jamSelesai: '',
  keperluan: '',
};

export default function Home() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [status, setStatus] = useState('idle');
  const [toast, setToast] = useState({ show: false, message: '', type: 'error' });
  const [showSuccessAnim, setShowSuccessAnim] = useState(false);
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [schedules, setSchedules] = useState([]);
  const [loadingSchedules, setLoadingSchedules] = useState(true);
  const [fetchError, setFetchError] = useState('');

  const showToast = useCallback((message, type = 'error') => {
    setToast({ show: true, message, type });
  }, []);

  useEffect(() => {
    if (!toast.show) return;
    const timer = setTimeout(() => {
      setToast((prev) => ({ ...prev, show: false }));
    }, 4000);
    return () => clearTimeout(timer);
  }, [toast.show]);

  useEffect(() => {
    if (!isModalOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setIsModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen]);

  const reloadSchedules = useCallback(async () => {
    setLoadingSchedules(true);
    setFetchError('');
    try {
      const snapshot = await getDocs(query(collection(db, 'peminjaman')));
      setSchedules(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch (error) {
      console.error('Gagal mengambil jadwal:', error);
      setFetchError('Gagal memuat jadwal dari server. Periksa koneksi lalu coba lagi.');
    } finally {
      setLoadingSchedules(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadInitial() {
      try {
        const snapshot = await getDocs(query(collection(db, 'peminjaman')));
        if (!cancelled) {
          setSchedules(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
          setFetchError('');
        }
      } catch (error) {
        console.error('Gagal mengambil jadwal:', error);
        if (!cancelled) {
          setFetchError('Gagal memuat jadwal dari server. Periksa koneksi lalu coba lagi.');
        }
      } finally {
        if (!cancelled) setLoadingSchedules(false);
      }
    }
    loadInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const totalRows = Math.ceil((firstDayOfMonth + daysInMonth) / 7);
  const desktopRowsClass =
    totalRows === 6 ? 'md:grid-rows-6' : totalRows === 4 ? 'md:grid-rows-4' : 'md:grid-rows-5';
  const todayKey = formatLocalDateKey(new Date());
  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}-`;

  const monthBookings = schedules
    .filter((b) => typeof b.tanggal === 'string' && b.tanggal.startsWith(monthPrefix) && b.status !== 'ditolak')
    .sort((a, b) => (a.tanggal === b.tanggal ? a.jamMulai.localeCompare(b.jamMulai) : a.tanggal.localeCompare(b.tanggal)));

  const handleDateClick = (dateString) => {
    setFormData((prev) => ({ ...prev, tanggal: dateString }));
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus('loading');

    if (!formData.jamMulai || !formData.jamSelesai) {
      showToast('Jam mulai dan jam selesai wajib dipilih.', 'error');
      setStatus('idle');
      return;
    }

    if (formData.jamMulai >= formData.jamSelesai) {
      showToast('Jam selesai harus lebih dari jam mulai.', 'error');
      setStatus('idle');
      return;
    }

    try {
      const q = query(collection(db, 'peminjaman'), where('tanggal', '==', formData.tanggal));
      const querySnapshot = await getDocs(q);
      const dayList = querySnapshot.docs.map((d) => d.data());
      const conflict = hasTimeConflict(dayList, formData.jamMulai, formData.jamSelesai);

      if (conflict) {
        showToast(
          `Ruang dipakai pukul ${conflict.jamMulai}-${conflict.jamSelesai} (${conflict.keperluan || 'kegiatan lain'}).`,
          'error',
        );
        setStatus('idle');
        return;
      }

      await addDoc(collection(db, 'peminjaman'), {
        ...formData,
        status: 'menunggu',
        createdAt: new Date(),
      });

      await reloadSchedules();

      const adminDoc = await getDoc(doc(db, 'settings', 'general'));
      const nomorAdmin =
        adminDoc.exists() && adminDoc.data().adminWaNumber ? adminDoc.data().adminWaNumber : '6281234567890';

      const pesanWA = `*Permohonan Peminjaman Aula*%0A%0AAcara : ${formData.keperluan}%0ANama : ${formData.nama}%0ABidang : ${formData.bidang}%0ATanggal : ${formatDateId(formData.tanggal)}%0AJam : ${formData.jamMulai} - ${formData.jamSelesai}%0A%0AMohon Persetujuan untuk Peminjaman Ruang Aula pada Aplikasi.%0ATerima kasih.`;
      const waLink = `https://wa.me/${nomorAdmin}?text=${pesanWA}`;

      showToast('Permohonan tersimpan. Membuka WhatsApp admin...', 'success');
      setFormData(INITIAL_FORM);
      setIsModalOpen(false);
      setShowSuccessAnim(true);

      setTimeout(() => {
        setShowSuccessAnim(false);
        const opened = window.open(waLink, '_blank', 'noopener,noreferrer');
        if (!opened) {
          window.location.href = waLink;
        }
      }, 1500);
    } catch (error) {
      console.error(error);
      showToast('Terjadi kesalahan sistem saat menyimpan jadwal.', 'error');
    } finally {
      setStatus('idle');
    }
  };

  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));

  return (
    <main className="min-h-screen md:h-dvh md:overflow-hidden bg-[#f8fafc] md:p-4 lg:p-6 relative selection:bg-blue-900 selection:text-white flex flex-col">
      {showSuccessAnim && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-50 flex items-center justify-center bg-white/90 backdrop-blur-sm"
        >
          <div className="w-72 h-72 md:w-80 md:h-80 flex flex-col items-center justify-center text-center px-4">
            <Lottie animationData={successAnimation} loop={false} />
            <p className="text-xl md:text-2xl font-extrabold text-emerald-700 mt-4">Berhasil Tersimpan!</p>
          </div>
        </div>
      )}

      <div
        role="status"
        aria-live="polite"
        className={`fixed top-5 right-5 z-50 max-w-[calc(100vw-2.5rem)] transform transition-all duration-300 ${
          toast.show ? 'translate-y-0 opacity-100' : '-translate-y-4 opacity-0 pointer-events-none'
        }`}
      >
        <div
          className={`px-5 py-3.5 rounded-xl shadow-lg text-white font-medium flex items-center gap-3 ${
            toast.type === 'error' ? 'bg-orange-700' : 'bg-emerald-700'
          }`}
        >
          <p className="text-sm">{toast.message}</p>
        </div>
      </div>

      <div className="max-w-6xl mx-auto w-full md:flex-1 md:min-h-0 flex flex-col">
        <div className="bg-white p-4 md:p-5 md:rounded-2xl border-b md:border border-slate-200 min-h-screen md:min-h-0 md:flex-1 flex flex-col">
          <header className="flex flex-col md:flex-row justify-between items-start md:items-center mb-4 gap-3 shrink-0">
            <div>
              <p className="text-xs font-bold text-orange-700 uppercase tracking-wider">
                Dinas Lingkungan Hidup Kabupaten Sragen
              </p>
              <h1 className="text-2xl md:text-3xl font-extrabold text-blue-900 tracking-tight mt-0.5">
                {getMonthName(month)} {year}
              </h1>
              <p className="text-sm font-medium text-slate-700 mt-1">
                Pilih tanggal pada kalender untuk mengajukan peminjaman aula.
              </p>
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto">
              <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 flex-1 md:flex-none">
                <button
                  type="button"
                  onClick={prevMonth}
                  aria-label="Bulan sebelumnya"
                  className="min-h-[44px] min-w-[44px] px-3 rounded-lg hover:bg-white text-blue-900 transition-colors flex items-center justify-center flex-1 md:flex-none"
                >
                  <svg className="w-5 h-5" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentDate(new Date())}
                  className="min-h-[44px] px-4 rounded-lg text-sm font-bold text-blue-900 hover:bg-white transition-colors flex-1 md:flex-none"
                >
                  Hari Ini
                </button>
                <button
                  type="button"
                  onClick={nextMonth}
                  aria-label="Bulan berikutnya"
                  className="min-h-[44px] min-w-[44px] px-3 rounded-lg hover:bg-white text-blue-900 transition-colors flex items-center justify-center flex-1 md:flex-none"
                >
                  <svg className="w-5 h-5" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>

              <Link
                href="/admin/settings"
                aria-label="Buka Pengaturan Admin"
                className="min-h-[44px] min-w-[44px] px-3 bg-white hover:bg-slate-100 rounded-xl text-slate-700 hover:text-blue-900 border border-slate-300 flex items-center justify-center transition-colors"
              >
                <svg className="w-5 h-5" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                  />
                </svg>
              </Link>
            </div>
          </header>

          {loadingSchedules && (
            <div role="status" className="mb-4 p-4 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-sm font-semibold">
              Memuat jadwal peminjaman aula...
            </div>
          )}

          {fetchError && (
            <div
              role="alert"
              className="mb-4 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-sm font-semibold flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <span>{fetchError}</span>
              <button
                type="button"
                onClick={reloadSchedules}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-sm font-bold self-start sm:self-auto"
              >
                Coba Lagi
              </button>
            </div>
          )}

          <div className="border border-slate-200 rounded-2xl bg-white overflow-hidden md:flex-1 md:min-h-0 flex flex-col">
            <div className="grid grid-cols-7 bg-slate-50 border-b border-slate-200 shrink-0">
              {DAY_NAMES.map((day) => (
                <div key={day} className="py-2.5 text-center text-xs font-bold text-slate-700 uppercase tracking-wider">
                  {day}
                </div>
              ))}
            </div>

            <div className={`grid grid-cols-7 ${desktopRowsClass} md:flex-1 md:min-h-0 gap-px bg-slate-200`}>
              {Array.from({ length: firstDayOfMonth }).map((_, i) => (
                <div key={`empty-${i}`} className="bg-slate-50 min-h-[52px] md:min-h-0 p-1.5 md:p-2" />
              ))}

              {Array.from({ length: daysInMonth }).map((_, i) => {
                const day = i + 1;
                const dateString = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const weekend = isWeekendDate(dateString);
                const dayBookings = schedules
                  .filter((b) => b.tanggal === dateString && b.status !== 'ditolak')
                  .sort((a, b) => a.jamMulai.localeCompare(b.jamMulai));
                const isToday = dateString === todayKey;

                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => handleDateClick(dateString)}
                    aria-label={`Ajukan peminjaman ${formatDateId(dateString)}, ${dayBookings.length} jadwal`}
                    className={`min-h-[52px] md:min-h-0 p-1.5 md:p-2 text-left transition-colors flex flex-col items-center md:items-stretch justify-between md:justify-start relative group overflow-hidden ${
                      weekend ? 'bg-orange-50/50 hover:bg-orange-100/60' : 'bg-white hover:bg-blue-50/60'
                    }`}
                  >
                    <span
                      className={`inline-flex items-center justify-center w-7 h-7 md:w-7 md:h-7 text-xs md:text-sm font-bold rounded-full shrink-0 ${
                        isToday
                          ? 'bg-orange-700 text-white'
                          : weekend
                            ? 'text-orange-800'
                            : 'text-blue-900 group-hover:text-blue-700'
                      }`}
                    >
                      {day}
                    </span>

                    {dayBookings.length > 0 && (
                      <span className="md:hidden mt-1 text-[11px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900">
                        {dayBookings.length}
                      </span>
                    )}

                    <div className="hidden md:flex md:flex-col gap-1 mt-1 w-full min-h-0 overflow-hidden">
                      {dayBookings.slice(0, 2).map((b) => (
                        <div
                          key={b.id}
                          title={`${b.jamMulai}-${b.jamSelesai} | ${b.nama} (${b.bidang})`}
                          className={`text-[11px] px-1.5 py-0.5 rounded truncate font-medium border shrink-0 ${
                            b.status === 'disetujui'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                              : 'border-orange-200 bg-orange-50 text-orange-900'
                          }`}
                        >
                          <span className="font-bold mr-1">{b.jamMulai}</span>
                          {b.keperluan}
                        </div>
                      ))}
                      {dayBookings.length > 2 && (
                        <span className="text-[11px] font-bold text-blue-700 px-1">
                          +{dayBookings.length - 2} lainnya
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap gap-4 mt-3 text-xs font-bold text-slate-700 bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-200 shrink-0">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-orange-700 inline-block" aria-hidden="true" />
              Menunggu Persetujuan
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-emerald-700 inline-block" aria-hidden="true" />
              Disetujui
            </div>
          </div>

          <section className="md:hidden mt-6" aria-label="Daftar jadwal bulan ini">
            <h2 className="text-base font-bold text-blue-900 mb-3">
              Jadwal {getMonthName(month)} {year}
            </h2>
            {monthBookings.length === 0 ? (
              <p className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-4">
                Belum ada jadwal peminjaman pada bulan ini.
              </p>
            ) : (
              <div className="space-y-2.5">
                {monthBookings.map((b) => (
                  <div key={b.id} className="p-3.5 rounded-xl border border-slate-200 bg-white flex justify-between items-start gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-blue-900">{formatDateId(b.tanggal)}</p>
                      <p className="text-sm font-bold text-slate-900 mt-0.5">
                        {b.jamMulai} - {b.jamSelesai} WIB
                      </p>
                      <p className="text-xs text-slate-700 mt-1 truncate">
                        {b.keperluan} ({b.nama})
                      </p>
                    </div>
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-lg shrink-0 ${
                        b.status === 'disetujui' ? 'bg-emerald-100 text-emerald-900' : 'bg-orange-100 text-orange-900'
                      }`}
                    >
                      {b.status === 'disetujui' ? 'Disetujui' : 'Menunggu'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {isModalOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 z-50 flex items-end md:items-center justify-center md:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-booking-title"
            className="bg-white p-6 md:p-8 rounded-t-2xl md:rounded-2xl shadow-2xl w-full max-w-xl relative border-t-4 border-emerald-700 max-h-[90vh] overflow-y-auto"
          >
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              aria-label="Tutup form peminjaman"
              className="absolute top-4 right-4 min-h-[44px] min-w-[44px] text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl flex items-center justify-center transition-colors"
            >
              <svg className="w-5 h-5" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            <div className="mb-6 border-b border-slate-200 pb-4 pr-12">
              <h2 id="modal-booking-title" className="text-2xl font-extrabold text-blue-900 tracking-tight">
                Form Peminjaman
              </h2>
              <p className="text-slate-700 text-sm mt-2 font-medium flex items-center flex-wrap gap-2">
                Tanggal terpilih:
                <span className="font-bold text-orange-900 bg-orange-100 px-3 py-1 rounded-lg">
                  {formatDateId(formData.tanggal)}
                </span>
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="input-keperluan" className="block text-xs font-bold text-slate-800 mb-1.5 uppercase tracking-wider">
                  Acara / Keperluan
                </label>
                <input
                  id="input-keperluan"
                  type="text"
                  required
                  value={formData.keperluan}
                  onChange={(e) => setFormData({ ...formData, keperluan: e.target.value })}
                  className="w-full border border-slate-300 rounded-xl p-3 text-slate-900 bg-white focus:border-blue-700 transition-colors font-medium"
                  placeholder="Contoh: Rapat Evaluasi AMDAL"
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex-1">
                  <label htmlFor="input-nama" className="block text-xs font-bold text-slate-800 mb-1.5 uppercase tracking-wider">
                    Nama Peminjam
                  </label>
                  <input
                    id="input-nama"
                    type="text"
                    required
                    value={formData.nama}
                    onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl p-3 text-slate-900 bg-white focus:border-blue-700 transition-colors font-medium"
                    placeholder="Nama Lengkap"
                  />
                </div>
                <div className="flex-1">
                  <label htmlFor="select-bidang" className="block text-xs font-bold text-slate-800 mb-1.5 uppercase tracking-wider">
                    Bidang
                  </label>
                  <select
                    id="select-bidang"
                    required
                    value={formData.bidang}
                    onChange={(e) => setFormData({ ...formData, bidang: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl p-3 text-slate-900 bg-white focus:border-blue-700 transition-colors font-medium"
                  >
                    <option value="" disabled>
                      Pilih Bidang
                    </option>
                    <option value="Sekretariat">Sekretariat</option>
                    <option value="Bidang 1 (P3LH)">Bidang 1 (P3LH)</option>
                    <option value="Bidang 2 (PPLH)">Bidang 2 (PPLH)</option>
                    <option value="Bidang 3 (Persampahan)">Bidang 3 (Persampahan)</option>
                    <option value="Pihak Luar">Pihak Luar</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="select-jam-mulai" className="block text-xs font-bold text-slate-800 mb-1.5 uppercase tracking-wider">
                    Jam Mulai
                  </label>
                  <select
                    id="select-jam-mulai"
                    required
                    value={formData.jamMulai}
                    onChange={(e) => setFormData({ ...formData, jamMulai: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl p-3 text-slate-900 bg-white focus:border-blue-700 transition-colors font-medium"
                  >
                    <option value="" disabled>
                      Pilih Jam
                    </option>
                    {TIME_OPTIONS.map((time) => (
                      <option key={time} value={time}>
                        {time}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="select-jam-selesai" className="block text-xs font-bold text-slate-800 mb-1.5 uppercase tracking-wider">
                    Jam Selesai
                  </label>
                  <select
                    id="select-jam-selesai"
                    required
                    value={formData.jamSelesai}
                    onChange={(e) => setFormData({ ...formData, jamSelesai: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl p-3 text-slate-900 bg-white focus:border-blue-700 transition-colors font-medium"
                  >
                    <option value="" disabled>
                      Pilih Jam
                    </option>
                    {TIME_OPTIONS.map((time) => (
                      <option key={time} value={time}>
                        {time}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={status === 'loading'}
                className="w-full min-h-[48px] mt-4 bg-emerald-700 hover:bg-emerald-800 active:bg-emerald-900 text-white font-bold rounded-xl px-4 py-3 transition-colors disabled:opacity-60"
              >
                {status === 'loading' ? 'Mengecek Jadwal...' : 'Kirim Permohonan via WhatsApp'}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-200">
              <h3 className="text-xs font-bold text-slate-800 mb-3 uppercase tracking-wider">
                Jadwal yang sudah terisi hari ini:
              </h3>

              {(() => {
                const dayBookings = schedules
                  .filter((b) => b.tanggal === formData.tanggal && b.status !== 'ditolak')
                  .sort((a, b) => a.jamMulai.localeCompare(b.jamMulai));

                if (dayBookings.length === 0) {
                  return (
                    <div className="bg-emerald-50 text-emerald-900 p-3.5 rounded-xl border border-emerald-200 text-sm font-semibold flex items-center gap-2.5">
                      <svg className="w-5 h-5 text-emerald-700 shrink-0" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      Ruangan masih kosong seharian.
                    </div>
                  );
                }

                return (
                  <div className="space-y-2.5 max-h-44 overflow-y-auto pr-1">
                    {dayBookings.map((b) => (
                      <div key={b.id} className="flex justify-between items-center p-3 bg-slate-50 rounded-xl border border-slate-200 gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-blue-900">
                            {b.jamMulai} - {b.jamSelesai} WIB
                          </p>
                          <p className="text-xs font-semibold text-slate-700 mt-0.5">
                            {b.nama} ({b.bidang})
                          </p>
                          <p className="text-xs text-slate-700 mt-0.5 truncate">{b.keperluan}</p>
                        </div>
                        <span
                          className={`text-xs font-bold px-2.5 py-1 rounded-lg shrink-0 ${
                            b.status === 'disetujui' ? 'bg-emerald-100 text-emerald-900' : 'bg-orange-100 text-orange-900'
                          }`}
                        >
                          {b.status === 'disetujui' ? 'Disetujui' : 'Menunggu'}
                        </span>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
