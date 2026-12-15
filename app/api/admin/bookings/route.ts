import { NextResponse } from 'next/server';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '@/app/firebaseConfig';
import { isAdminAuthenticated } from '@/app/lib/adminAuth';

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const settingsSnap = await getDoc(doc(db, 'settings', 'general'));
    const adminWaNumber = settingsSnap.exists() ? settingsSnap.data().adminWaNumber || '' : '';

    const pendingSnap = await getDocs(query(collection(db, 'peminjaman'), where('status', '==', 'menunggu')));
    const pending = pendingSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

    const approvedSnap = await getDocs(query(collection(db, 'peminjaman'), where('status', '==', 'disetujui')));
    const approved = approvedSnap.docs.map((d) => ({ id: d.id, ...d.data() })) as Array<{
      id: string;
      tanggal?: string;
      jamMulai?: string;
    }>;

    approved.sort((a, b) => {
      const dateA = new Date(`${a.tanggal || ''}T${a.jamMulai || '00:00'}`).getTime();
      const dateB = new Date(`${b.tanggal || ''}T${b.jamMulai || '00:00'}`).getTime();
      return dateB - dateA;
    });

    return NextResponse.json({ adminWaNumber, pending, approved });
  } catch (error) {
    console.error('Gagal mengambil data admin:', error);
    return NextResponse.json({ error: 'Gagal mengambil data dari database.' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const id = typeof body?.id === 'string' ? body.id.trim() : '';
    const status = body?.status;

    if (!id || (status !== 'disetujui' && status !== 'ditolak')) {
      return NextResponse.json({ error: 'Data validasi tidak valid.' }, { status: 400 });
    }

    await updateDoc(doc(db, 'peminjaman', id), { status });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Gagal mengubah status:', error);
    return NextResponse.json({ error: 'Gagal mengubah status jadwal.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = (searchParams.get('id') || '').trim();
    if (!id) {
      return NextResponse.json({ error: 'ID jadwal wajib diisi.' }, { status: 400 });
    }

    await deleteDoc(doc(db, 'peminjaman', id));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Gagal menghapus jadwal:', error);
    return NextResponse.json({ error: 'Gagal menghapus jadwal.' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const raw = typeof body?.adminWaNumber === 'string' ? body.adminWaNumber.trim() : '';
    const cleaned = raw.replace(/\D/g, '');

    if (!cleaned || cleaned.length < 9 || cleaned.length > 16) {
      return NextResponse.json(
        { error: 'Nomor WhatsApp harus berupa 9-16 digit angka (contoh: 6281234567890).' },
        { status: 400 },
      );
    }

    await setDoc(doc(db, 'settings', 'general'), { adminWaNumber: cleaned }, { merge: true });
    return NextResponse.json({ ok: true, adminWaNumber: cleaned });
  } catch (error) {
    console.error('Gagal menyimpan nomor WA:', error);
    return NextResponse.json({ error: 'Gagal menyimpan nomor WhatsApp.' }, { status: 500 });
  }
}
