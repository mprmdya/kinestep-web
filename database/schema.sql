-- ========================================================
-- SKEMA DATABASE LANGKAHCERIA / KINESTEP
-- Kompatibel dengan: PostgreSQL, Supabase, SQLite, MySQL 8.0+
-- ========================================================

-- 1. TABEL PENGGUNA (AKUN ORANG TUA / TERAPIS)
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'parent', -- 'parent' | 'therapist' | 'admin'
    phone VARCHAR(30),
    avatar_color VARCHAR(30) DEFAULT 'indigo',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- 2. TABEL PROFIL ANAK (TERHUBUNG KE PENGGUNA/ORANG TUA)
CREATE TABLE IF NOT EXISTS children (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    name VARCHAR(100) NOT NULL,
    birth_date DATE,
    age_years INT DEFAULT 7,
    age_months INT DEFAULT 4,
    gender VARCHAR(10) DEFAULT 'male', -- 'male' | 'female'
    weight_kg NUMERIC(5,2) DEFAULT 23.5,
    device_id VARCHAR(50) DEFAULT 'KP-041',
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_children_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_children_user_id ON children(user_id);

-- 3. TABEL SESI LATIHAN MOTORIK
CREATE TABLE IF NOT EXISTS exercise_sessions (
    id VARCHAR(36) PRIMARY KEY,
    child_id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    game_mode VARCHAR(30) NOT NULL, -- 'visual' (Visual & Suara) | 'challenge' (Tantangan Terukur)
    direction_mode VARCHAR(20) DEFAULT 'ACAK', -- 'ACAK' | 'KIRI' | 'ATAS' | 'BAWAH' | 'KANAN'
    total_steps INT NOT NULL DEFAULT 4,
    correct_steps INT NOT NULL DEFAULT 0,
    score INT NOT NULL DEFAULT 0,
    avg_reaction_time_sec NUMERIC(4,2) NOT NULL,
    avg_reaction_time_ms INT NOT NULL,
    motor_status VARCHAR(30) DEFAULT 'RINGAN', -- 'RINGAN' | 'SEDANG' | 'MEMBUTUHKAN EVALUASI'
    avg_pressure_kg NUMERIC(5,2) DEFAULT 18.5,
    device_id VARCHAR(50) DEFAULT 'KP-041',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_sessions_child FOREIGN KEY (child_id) REFERENCES children(id) ON DELETE CASCADE,
    CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_child_id ON exercise_sessions(child_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON exercise_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_created_at ON exercise_sessions(created_at DESC);

-- 4. TABEL DETAIL LANGKAH/PIJAKAN TIAP SESI (LOG DETIK & TEKANAN)
CREATE TABLE IF NOT EXISTS session_steps (
    id VARCHAR(36) PRIMARY KEY,
    session_id VARCHAR(36) NOT NULL,
    step_number INT NOT NULL,
    target_panel VARCHAR(10) NOT NULL, -- 'KIRI' | 'ATAS' | 'BAWAH' | 'KANAN'
    actual_panel VARCHAR(10) NOT NULL, -- 'KIRI' | 'ATAS' | 'BAWAH' | 'KANAN' | 'TIMEOUT'
    is_correct BOOLEAN NOT NULL,
    reaction_time_sec NUMERIC(4,2) NOT NULL,
    score INT NOT NULL,
    pressure_kg NUMERIC(5,2) DEFAULT 0.0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_steps_session FOREIGN KEY (session_id) REFERENCES exercise_sessions(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_steps_session_id ON session_steps(session_id);

-- ========================================================
-- DATA CONTOH AWAL (SEED DATA UNTUK PENGUJIAN)
-- ========================================================

-- Akun Default: Bunda Rani (Password demo: password123)
INSERT INTO users (id, name, email, password_hash, role, phone, avatar_color)
VALUES (
    'usr-001',
    'Rani Kusuma',
    'rani.kusuma@email.com',
    '$2a$10$demoHashedPasswordRani1234567890abcdef',
    'parent',
    '081234567890',
    'indigo'
) ON CONFLICT (email) DO NOTHING;

-- Anak: Hanafi
INSERT INTO children (id, user_id, name, birth_date, age_years, age_months, gender, weight_kg, device_id, notes)
VALUES (
    'chd-001',
    'usr-001',
    'Hanafi',
    '2019-07-15',
    7,
    4,
    'male',
    23.5,
    'KP-041',
    'Latihan koordinasi motorik kaki dan waktu respons visual-suara.'
) ON CONFLICT (id) DO NOTHING;

-- Riwayat Sesi Awal
INSERT INTO exercise_sessions (id, child_id, user_id, game_mode, direction_mode, total_steps, correct_steps, score, avg_reaction_time_sec, avg_reaction_time_ms, motor_status, avg_pressure_kg)
VALUES
    ('ses-001', 'chd-001', 'usr-001', 'visual', 'ACAK', 3, 2, 85, 0.42, 420, 'RINGAN', 18.5),
    ('ses-002', 'chd-001', 'usr-001', 'visual', 'ACAK', 3, 3, 95, 0.48, 480, 'RINGAN', 18.2),
    ('ses-003', 'chd-001', 'usr-001', 'visual', 'ACAK', 3, 3, 90, 0.51, 510, 'RINGAN', 18.0)
ON CONFLICT (id) DO NOTHING;
