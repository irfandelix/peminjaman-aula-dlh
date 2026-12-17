const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export const DAY_NAMES = ['Ming', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export function getMonthName(monthIndex: number): string {
  return MONTH_NAMES[monthIndex] ?? '';
}

export function formatDateId(dateString: string): string {
  if (!dateString) return '';
  const parts = dateString.split('-');
  if (parts.length !== 3) return dateString;
  const [year, month, day] = parts;
  const monthName = MONTH_NAMES[parseInt(month, 10) - 1] ?? '';
  return `${day} ${monthName} ${year}`;
}

export function formatLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isWeekendDate(dateString: string): boolean {
  const [y, m, d] = dateString.split('-').map(Number);
  if (!y || !m || !d) return false;
  const day = new Date(y, m - 1, d).getDay();
  return day === 0 || day === 6;
}

export function generateTimeOptions(): string[] {
  const options: string[] = [];
  for (let h = 0; h < 24; h++) {
    for (let m = 0; m < 60; m += 15) {
      options.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
    }
  }
  return options;
}

export const TIME_OPTIONS = generateTimeOptions();

export interface BookingItem {
  id: string;
  nama: string;
  bidang: string;
  tanggal: string;
  jamMulai: string;
  jamSelesai: string;
  keperluan: string;
  status: string;
}

export function hasTimeConflict(
  existing: Pick<BookingItem, 'jamMulai' | 'jamSelesai' | 'status'>[],
  jamMulai: string,
  jamSelesai: string,
): Pick<BookingItem, 'jamMulai' | 'jamSelesai' | 'status'> | undefined {
  return existing.find(
    (b) => b.status !== 'ditolak' && jamMulai < b.jamSelesai && jamSelesai > b.jamMulai,
  );
}

export function buildWhatsAppUrl(
  phone: string,
  data: { keperluan: string; nama: string; bidang: string; tanggal: string; jamMulai: string; jamSelesai: string },
): string {
  const message = [
    '*Permohonan Peminjaman Aula*',
    '',
    `Acara : ${data.keperluan}`,
    `Nama : ${data.nama}`,
    `Bidang : ${data.bidang}`,
    `Tanggal : ${formatDateId(data.tanggal)}`,
    `Jam : ${data.jamMulai} - ${data.jamSelesai}`,
    '',
    'Mohon Persetujuan untuk Peminjaman Ruang Aula pada Aplikasi.',
    'Terima kasih.',
  ].join('\n');
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
