// ========================================================
// DATABASE SERVICE (PERSISTENSI LOKAL BROWSER / LOCALSTORAGE)
// Mengimplementasikan model database terpadu untuk Akun User,
// Profil Anak, dan Catatan Sesi Latihan Motorik Kinestep.
// ========================================================

const DB_KEY = 'kinestep_database_v1';
const SESSION_KEY = 'kinestep_active_user_session';

// Data bawaan awal (seed data)
const INITIAL_DATABASE = {
  users: [
    {
      id: 'usr-001',
      name: 'Rani Kusuma',
      displayName: 'Bunda Rani',
      email: 'rani.kusuma@email.com',
      password: 'password123', // Demo password
      role: 'parent',
      phone: '081234567890',
      avatarColor: 'indigo',
      createdAt: '2026-05-10T08:00:00.000Z',
    },
  ],
  children: [
    {
      id: 'chd-001',
      userId: 'usr-001',
      name: 'Hanafi',
      age: '7 tahun 4 bulan',
      ageYears: 7,
      ageMonths: 4,
      gender: 'Laki-laki',
      weightKg: 23.5,
      deviceId: 'KP-041',
      notes: 'Latihan koordinasi motorik kaki dan waktu respons visual-suara.',
      createdAt: '2026-05-10T08:30:00.000Z',
    },
  ],
  sessions: [
    {
      id: 'ses-001',
      userId: 'usr-001',
      childId: 'chd-001',
      date: 'Sen, 20 Mei',
      mode: 'Latihan visual & suara',
      avgMs: 420,
      accuracy: '2/3 tepat',
      createdAt: '2026-05-20T10:00:00.000Z',
    },
    {
      id: 'ses-002',
      userId: 'usr-001',
      childId: 'chd-001',
      date: 'Sab, 18 Mei',
      mode: 'Latihan visual & suara',
      avgMs: 480,
      accuracy: '3/3 tepat',
      createdAt: '2026-05-18T10:00:00.000Z',
    },
    {
      id: 'ses-003',
      userId: 'usr-001',
      childId: 'chd-001',
      date: 'Kam, 15 Mei',
      mode: 'Latihan visual & suara',
      avgMs: 510,
      accuracy: '3/3 tepat',
      createdAt: '2026-05-15T10:00:00.000Z',
    },
  ],
};

// Ambil seluruh database
export function getDb() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) {
      localStorage.setItem(DB_KEY, JSON.stringify(INITIAL_DATABASE));
      return INITIAL_DATABASE;
    }
    const parsed = JSON.parse(raw);
    return {
      users: parsed.users || INITIAL_DATABASE.users,
      children: parsed.children || INITIAL_DATABASE.children,
      sessions: parsed.sessions || INITIAL_DATABASE.sessions,
    };
  } catch (err) {
    console.error('Gagal membaca database lokal:', err);
    return INITIAL_DATABASE;
  }
}

// Simpan database
export function saveDb(data) {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(data));
  } catch (err) {
    console.error('Gagal menyimpan ke database lokal:', err);
  }
}

// Ambil sesi user yang sedang login
export function getSessionUser() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// Simpan sesi user yang login
export function setSessionUser(user) {
  try {
    if (!user) {
      localStorage.removeItem(SESSION_KEY);
    } else {
      localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    }
  } catch (err) {
    console.error('Gagal menyimpan session user:', err);
  }
}

// ==========================================
// OPERASI TABEL USER & OTENTIKASI
// ==========================================

export function findUserByEmail(email) {
  const db = getDb();
  const normalized = email.trim().toLowerCase();
  return db.users.find((u) => u.email.toLowerCase() === normalized) || null;
}

export function authenticateUser(email, password) {
  const user = findUserByEmail(email);
  if (!user) {
    throw new Error('Email tidak ditemukan. Silakan periksa kembali atau daftar akun baru.');
  }
  if (user.password !== password) {
    throw new Error('Kata sandi yang Anda masukkan salah.');
  }

  // Sembunyikan password di session
  const { password: _p, ...safeUser } = user;
  setSessionUser(safeUser);
  return safeUser;
}

export function registerUser({ name, email, password, childName = '', childAge = '7 tahun' }) {
  const normalizedEmail = email.trim().toLowerCase();
  const db = getDb();

  const existing = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
  if (existing) {
    throw new Error('Email ini sudah terdaftar. Silakan masuk menggunakan akun Anda.');
  }

  const userId = `usr-${Date.now()}`;
  const displayName = name.toLowerCase().includes('bunda') || name.toLowerCase().includes('ayah')
    ? name
    : `Bunda ${name.split(' ')[0]}`;

  const newUser = {
    id: userId,
    name: name.trim(),
    displayName,
    email: normalizedEmail,
    password: password,
    role: 'parent',
    phone: '',
    avatarColor: ['indigo', 'blue', 'pink', 'purple', 'emerald'][Math.floor(Math.random() * 5)],
    createdAt: new Date().toISOString(),
  };

  db.users.push(newUser);

  // Buat profil anak default
  const newChild = {
    id: `chd-${Date.now()}`,
    userId: userId,
    name: childName.trim() || 'Hanafi',
    age: childAge || '7 tahun',
    ageYears: 7,
    ageMonths: 0,
    gender: 'Laki-laki',
    weightKg: 22.0,
    deviceId: 'KP-041',
    notes: 'Profil anak baru.',
    createdAt: new Date().toISOString(),
  };

  db.children.push(newChild);
  saveDb(db);

  const { password: _p, ...safeUser } = newUser;
  setSessionUser(safeUser);
  return { user: safeUser, child: newChild };
}

// ==========================================
// OPERASI PROFIL ANAK & RIWAYAT SESI
// ==========================================

export function getUserChildren(userId) {
  const db = getDb();
  return db.children.filter((c) => c.userId === userId);
}

export function addChildProfile(userId, childData) {
  const db = getDb();
  const child = {
    id: `chd-${Date.now()}`,
    userId,
    name: childData.name || 'Anak Ceria',
    age: childData.age || '6 tahun',
    ageYears: childData.ageYears || 6,
    ageMonths: childData.ageMonths || 0,
    gender: childData.gender || 'Laki-laki',
    weightKg: childData.weightKg || 20.0,
    deviceId: childData.deviceId || 'KP-041',
    notes: childData.notes || '',
    createdAt: new Date().toISOString(),
  };
  db.children.push(child);
  saveDb(db);
  return child;
}

export function getUserSessions(userId) {
  const db = getDb();
  return db.sessions.filter((s) => s.userId === userId);
}

export function saveUserSession(sessionRecord) {
  const db = getDb();
  const newSession = {
    id: `ses-${Date.now()}`,
    ...sessionRecord,
    createdAt: new Date().toISOString(),
  };
  db.sessions.unshift(newSession);
  saveDb(db);
  return newSession;
}
