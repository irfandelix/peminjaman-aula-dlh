'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { formatDateId } from '../../utils/date';

export default function AdminSettings() {
  const [checkingSession, setCheckingSession] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [loginError, setLoginError] = useState('');
  const [submittingLogin, setSubmittingLogin] = useState(false);

  const [waNumber, setWaNumber] = useState('');
  const [pendingBookings, setPendingBookings] = useState([]);
  const [approvedBookings, setApprovedBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [notice, setNotice] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const res = await fetch('/api/admin/bookings', { cache: 'no-store' });
      if (res.status === 401) {
        setIsAuthenticated(false);
        return;
      }
      if (!res.ok) throw new Error('Gagal mengambil data.');
      const data = await res.json();
      setWaNumber(data.adminWaNumber || '');
      setPendingBookings(data.pending || []);
      setApprovedBookings(data.approved || []);
    } catch (error) {
      console.error(error);
      setErrorMessage('Gagal memuat data dari server. Silakan muat ulang.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function checkSession() {
      try {
        const res = await fetch('/api/admin/session', { cache: 'no-store' });
        const data = await res.json();
        if (!cancelled && data.authenticated) {
          setIsAuthenticated(true);
          fetchData();
        }
      } catch (error) {
        console.error(error);
      } finally {
        if (!cancelled) setCheckingSession(false);
      }
    }
    checkSession();
    return () => {
      cancelled = true;
    };
  }, [fetchData]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setSubmittingLogin(true);
    setLoginError('');
    try {
      const res = await fetch('/api/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setLoginError(data.error || 'Passcode tidak valid.');
        setPasscode('');
        return;
      }
      setIsAuthenticated(true);
      setPasscode('');
      fetchData();
    } catch {
      setLoginError('Gagal terhubung ke server.');
    } finally {
      setSubmittingLogin(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/session', { method: 'DELETE' });
    setIsAuthenticated(false);
    setPendingBookings([]);
    setApprovedBookings([]);
  };

  const handleSaveWA = async (e) => {
    e.preventDefault();
    setNotice('');
    setErrorMessage('');
    try {
      const res = await fetch('/api/admin/bookings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminWaNumber: waNumber }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || 'Gagal menyimpan nomor WhatsApp.');
        return;
      }
      setWaNumber(data.adminWaNumber);
      setNotice('Nomor WhatsApp admin berhasil diperbarui.');
    } catch {
      setErrorMessage('Gagal menyimpan nomor WhatsApp.');
    }
  };

  const handleValidation = async (booking, newStatus) => {
    setNotice('');
    setErrorMessage('');
    try {
      const res = await fetch('/api/admin/bookings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: booking.id, status: newStatus }),
      });
      if (!res.ok) {
        setErrorMessage('Gagal mengubah status jadwal.');
        return;
      }
      setPendingBookings((prev) => prev.filter((b) => b.id !== booking.id));
      if (newStatus === 'disetujui') {
        setApprovedBookings((prev) =>
          [{ ...booking, status: 'disetujui' }, ...prev].sort((a, b) =>
            `${b.tanggal}T${b.jamMulai}`.localeCompare(`${a.tanggal}T${a.jamMulai}`),
          ),
        );
        setNotice(`Permohonan ${booking.nama} disetujui.`);
      } else {
        setNotice(`Permohonan ${booking.nama} ditolak.`);
      }
    } catch {
      setErrorMessage('Gagal mengubah status jadwal.');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Yakin ingin menghapus dan membatalkan jadwal ini secara permanen?')) return;
    setNotice('');
    setErrorMessage('');
    try {
      const res = await fetch(`/api/admin/bookings?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!res.ok) {
        setErrorMessage('Gagal menghapus jadwal.');
        return;
      }
      setApprovedBookings((prev) => prev.filter((b) => b.id !== id));
      setNotice('Jadwal berhasil dihapus.');
    } catch {
      setErrorMessage('Gagal menghapus jadwal.');
    }
  };

  if (checkingSession) {
    return (
      <main className="min-h-screen bg-[#f8fafc] flex flex-col items-center justify-center gap-3 p-4">
        <div className="w-10 h-10 border-4 border-slate-200 border-t-emerald-700 rounded-full animate-spin" />
        <p className="text-slate-700 font-semibold text-sm">Memeriksa sesi admin...</p>
      </main>
    );
  }

  if (!isAuthenticated) {
    return (
      <main className="min-h-screen bg-[#f8fafc] flex items-center justify-center p-4 selection:bg-blue-900 selection:text-white">
        <div className="bg-white p-8 rounded-2xl shadow-lg max-w-sm w-full border border-slate-200 border-t-4 border-t-emerald-700">
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-blue-50 text-blue-900 mb-4">
              <svg className="w-7 h-7" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                />
              </svg>
            </div>
            <h1 className="text-2xl font-extrabold text-blue-900 tracking-tight">Akses Admin</h1>
            <p className="text-sm font-medium text-slate-700 mt-1">Sistem Administrasi Aula DLH</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label htmlFor="admin-passcode" className="block text-xs font-bold text-slate-800 mb-1.5 uppercase tracking-wider">
                Passcode Admin
              </label>
              <input
                id="admin-passcode"
                type="password"
                required
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                className={`w-full border rounded-xl p-3.5 text-center text-xl tracking-[0.4em] font-mono ${
                  loginError ? 'border-rose-700 bg-rose-50 text-rose-900' : 'border-slate-300 bg-white text-slate-900'
                }`}
                placeholder="••••"
              />
              {loginError && (
                <p role="alert" className="text-rose-700 text-xs mt-2.5 text-center font-bold">
                  {loginError}
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={submittingLogin}
              className="w-full min-h-[48px] bg-blue-900 hover:bg-blue-800 text-white font-bold px-4 py-3 rounded-xl transition-colors disabled:opacity-60"
            >
              {submittingLogin ? 'Memverifikasi...' : 'Buka Dashboard'}
            </button>
          </form>

          <div className="mt-5 text-center">
            <Link href="/" className="text-sm font-semibold text-blue-700 hover:underline inline-block py-2">
              Kembali ke Kalender
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f8fafc] flex flex-col items-center justify-center gap-3 p-4">
        <div className="w-10 h-10 border-4 border-slate-200 border-t-emerald-700 rounded-full animate-spin" />
        <p className="text-blue-900 font-bold text-sm">Memuat data administrasi...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f8fafc] p-4 lg:p-8 selection:bg-blue-900 selection:text-white">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="bg-white p-6 rounded-2xl border border-slate-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <p className="text-xs font-bold text-orange-700 uppercase tracking-wider">DLH Kabupaten Sragen</p>
            <h1 className="text-2xl md:text-3xl font-extrabold text-blue-900 tracking-tight mt-1">Dashboard Admin</h1>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/"
              className="min-h-[44px] bg-slate-100 hover:bg-slate-200 text-blue-900 font-bold px-4 py-2.5 rounded-xl transition-colors text-sm border border-slate-300 flex items-center gap-2"
            >
              <svg className="w-4 h-4" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              Kembali ke Kalender
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[44px] bg-white hover:bg-rose-50 text-rose-700 font-bold px-4 py-2.5 rounded-xl transition-colors text-sm border border-rose-300"
            >
              Keluar
            </button>
          </div>
        </header>

        {notice && (
          <div role="status" className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-semibold">
            {notice}
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-sm font-semibold flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={fetchData}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-sm font-bold self-start sm:self-auto"
            >
              Muat Ulang
            </button>
          </div>
        )}

        <div className="grid lg:grid-cols-3 gap-6">
          <section className="lg:col-span-1">
            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <div className="flex items-center gap-3 mb-5">
                <div className="p-2.5 bg-emerald-50 rounded-xl border border-emerald-200">
                  <svg className="w-5 h-5 text-emerald-700" aria-hidden="true" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 00-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                  </svg>
                </div>
                <h2 className="text-lg font-bold text-blue-900">Nomor WhatsApp</h2>
              </div>

              <form onSubmit={handleSaveWA} className="space-y-4">
                <div>
                  <label htmlFor="admin-wa-input" className="block text-xs font-bold text-slate-800 mb-1.5 uppercase tracking-wider">
                    Tujuan Notifikasi
                  </label>
                  <input
                    id="admin-wa-input"
                    type="text"
                    required
                    value={waNumber}
                    onChange={(e) => setWaNumber(e.target.value)}
                    placeholder="6281234567890"
                    className="w-full border border-slate-300 rounded-xl p-3 text-slate-900 bg-white focus:border-emerald-700 font-medium"
                  />
                  <p className="text-xs text-slate-700 mt-2 leading-relaxed">
                    Gunakan awalan 62 tanpa tanda (+). Notifikasi peminjaman baru diarahkan ke nomor ini.
                  </p>
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[44px] bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-3 rounded-xl transition-colors"
                >
                  Simpan Nomor
                </button>
              </form>
            </div>
          </section>

          <section className="lg:col-span-2">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 h-full">
              <div className="flex items-center gap-3 mb-5 border-b border-slate-200 pb-4">
                <div className="p-2.5 bg-orange-50 rounded-xl border border-orange-200">
                  <svg className="w-5 h-5 text-orange-700" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-lg font-bold text-blue-900">Antrean Validasi</h2>
                  <p className="text-xs font-bold text-orange-700 uppercase tracking-wider">
                    {pendingBookings.length} Permohonan Menunggu
                  </p>
                </div>
              </div>

              {pendingBookings.length === 0 ? (
                <div className="text-center py-12 px-4 bg-slate-50 rounded-xl border border-dashed border-slate-300">
                  <h3 className="text-base font-bold text-blue-900 mb-1">Tidak ada antrean</h3>
                  <p className="text-sm text-slate-700">Semua permohonan peminjaman aula sudah ditindaklanjuti.</p>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {pendingBookings.map((booking) => (
                    <article key={booking.id} className="border border-slate-200 rounded-xl p-4 bg-white flex flex-col">
                      <div className="flex justify-between items-start gap-2 mb-3">
                        <div className="min-w-0">
                          <h3 className="font-extrabold text-blue-900 text-base truncate">{booking.nama}</h3>
                          <p className="text-xs font-bold text-slate-700 uppercase tracking-wider mt-0.5">{booking.bidang}</p>
                        </div>
                        <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-orange-100 text-orange-900 shrink-0">
                          Menunggu
                        </span>
                      </div>

                      <div className="space-y-2.5 mb-4 flex-1">
                        <div className="bg-orange-50 p-3 rounded-xl border border-orange-200">
                          <p className="text-xs font-bold text-orange-900 uppercase tracking-wider mb-0.5">Jadwal</p>
                          <p className="text-sm font-bold text-slate-900">{formatDateId(booking.tanggal)}</p>
                          <p className="text-sm font-bold text-slate-900">
                            {booking.jamMulai} - {booking.jamSelesai} WIB
                          </p>
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-0.5">Keperluan</p>
                          <p className="text-sm text-slate-800 leading-snug">{booking.keperluan}</p>
                        </div>
                      </div>

                      <div className="flex gap-2.5 mt-auto">
                        <button
                          type="button"
                          onClick={() => handleValidation(booking, 'disetujui')}
                          className="flex-1 min-h-[44px] bg-emerald-700 hover:bg-emerald-800 text-white py-2.5 rounded-xl text-sm font-bold transition-colors"
                        >
                          Setujui
                        </button>
                        <button
                          type="button"
                          onClick={() => handleValidation(booking, 'ditolak')}
                          className="flex-1 min-h-[44px] bg-rose-700 hover:bg-rose-800 text-white py-2.5 rounded-xl text-sm font-bold transition-colors"
                        >
                          Tolak
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>

        <section className="bg-white p-6 rounded-2xl border border-slate-200">
          <div className="flex items-center gap-3 mb-5 border-b border-slate-200 pb-4">
            <div className="p-2.5 bg-blue-50 rounded-xl border border-blue-200">
              <svg className="w-5 h-5 text-blue-700" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.5"
                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
            </div>
            <div>
              <h2 className="text-lg font-bold text-blue-900">Jadwal Terdaftar (Disetujui)</h2>
              <p className="text-xs font-bold text-blue-700 uppercase tracking-wider">{approvedBookings.length} Jadwal</p>
            </div>
          </div>

          {approvedBookings.length === 0 ? (
            <div className="text-center py-10 px-4 bg-slate-50 rounded-xl border border-dashed border-slate-300">
              <p className="text-sm font-medium text-slate-700">Belum ada jadwal yang disetujui.</p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {approvedBookings.map((booking) => (
                <article key={booking.id} className="border border-slate-200 rounded-xl p-4 bg-white flex flex-col">
                  <div className="flex justify-between items-start gap-2 mb-3">
                    <div className="min-w-0">
                      <h3 className="font-extrabold text-blue-900 text-base truncate">{booking.nama}</h3>
                      <p className="text-xs font-bold text-slate-700 uppercase tracking-wider mt-0.5">{booking.bidang}</p>
                    </div>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 shrink-0">
                      Disetujui
                    </span>
                  </div>

                  <div className="space-y-2.5 mb-4 flex-1">
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                      <p className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-0.5">Jadwal</p>
                      <p className="text-sm font-bold text-slate-900">{formatDateId(booking.tanggal)}</p>
                      <p className="text-sm font-bold text-slate-900">
                        {booking.jamMulai} - {booking.jamSelesai} WIB
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-0.5">Keperluan</p>
                      <p className="text-sm text-slate-800 leading-snug">{booking.keperluan}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDelete(booking.id)}
                    className="w-full min-h-[44px] mt-auto bg-rose-50 hover:bg-rose-700 text-rose-800 hover:text-white py-2.5 rounded-xl text-sm font-bold transition-colors border border-rose-200 hover:border-rose-700 flex items-center justify-center gap-2"
                  >
                    <svg className="w-4 h-4" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                      />
                    </svg>
                    Hapus Jadwal
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
