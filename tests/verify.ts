import assert from 'node:assert/strict';
import {
  buildWhatsAppUrl,
  formatDateId,
  formatLocalDateKey,
  hasTimeConflict,
  isWeekendDate,
  TIME_OPTIONS,
} from '../app/utils/date.ts';

assert.equal(formatDateId('2026-12-15'), '15 Desember 2026');
assert.equal(formatLocalDateKey(new Date(2026, 11, 15, 0, 30)), '2026-12-15');
assert.equal(isWeekendDate('2026-12-19'), true);
assert.equal(isWeekendDate('2026-12-15'), false);
assert.equal(TIME_OPTIONS.length, 96);

const bookings = [
  { jamMulai: '09:00', jamSelesai: '11:00', status: 'disetujui' },
  { jamMulai: '13:00', jamSelesai: '15:00', status: 'ditolak' },
];
assert.ok(hasTimeConflict(bookings, '10:00', '12:00'));
assert.equal(hasTimeConflict(bookings, '11:00', '12:00'), undefined);
assert.equal(hasTimeConflict(bookings, '13:30', '14:30'), undefined);

const waUrl = buildWhatsAppUrl('6281234567890', {
  keperluan: 'Sidang Dokumen Lingkungan 5 Ruas Jalan DPU & Pembahasan #1',
  nama: 'Budi',
  bidang: 'Bidang 1 (P3LH)',
  tanggal: '2026-12-17',
  jamMulai: '08:00',
  jamSelesai: '11:00',
});
const decodedWaText = new URL(waUrl).searchParams.get('text') || '';
assert.ok(decodedWaText.includes('Acara : Sidang Dokumen Lingkungan 5 Ruas Jalan DPU & Pembahasan #1'));
assert.ok(decodedWaText.includes('Nama : Budi'));
assert.ok(decodedWaText.includes('Jam : 08:00 - 11:00'));
assert.ok(decodedWaText.includes('Terima kasih.'));

console.log('All date/conflict checks passed.');
