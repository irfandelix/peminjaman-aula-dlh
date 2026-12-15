import assert from 'node:assert/strict';
import {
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

console.log('All date/conflict checks passed.');
