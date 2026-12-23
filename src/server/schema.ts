// Skema Drizzle untuk tabel bawaan Better Auth (user, session, account, verification).
// Akun guru disimpan di tabel `user` — plugin username menambah kolom username & displayUsername.
import { sql } from 'drizzle-orm'
import { DISPLAY_NAME_MAX, THEMES } from '#/lib/pengaturan-validation'
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  pgTable,
  smallint,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core'

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').default(false).notNull(),
  image: text('image'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at')
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
  username: text('username').unique(),
  displayUsername: text('display_username'),
  /** Nomor & ID anggota diisi trigger database (drizzle/0007_id_anggota.sql), jangan ditulis dari kode. */
  memberNumber: integer('member_number').unique(),
  memberId: text('member_id').unique(),
  /** true = hanya bisa masuk dengan ID anggota. Akun dari sebelum ada ID bernilai false (username/email masih berlaku). */
  loginRequiresId: boolean('login_requires_id').default(false).notNull(),
  // Nomor WhatsApp (format 628…), hanya tersimpan setelah pemiliknya memasukkan kode OTP yang
  // dikirim ke nomor itu (plugin phoneNumber Better Auth). Dipakai untuk pemulihan kata sandi.
  phoneNumber: text('phone_number').unique(),
  phoneNumberVerified: boolean('phone_number_verified'),
  // Kolom di bawah TIDAK didaftarkan ke Better Auth (additionalFields), jadi tidak bisa diubah
  // lewat /update-user dan tidak ikut terkirim di objek sesi. Hanya dibaca/ditulis #/server/kunci-login.
  /** 'guru' | 'admin'. Admin ditunjuk lewat `npm run jadikan-admin -- <username>`. */
  role: text('role').default('guru').notNull(),
  /** Salah kata sandi berturut-turut sejak kunci terakhir / login berhasil terakhir. */
  failedLoginCount: smallint('failed_login_count').default(0).notNull(),
  /** Berapa kali akun terkena kunci sementara sejak login berhasil terakhir. */
  loginLockCount: smallint('login_lock_count').default(0).notNull(),
  /** Kunci sementara (15 menit) berlaku sampai waktu ini. */
  loginLockedUntil: timestamp('login_locked_until'),
  /** Terkunci sampai dibuka admin. */
  loginNeedsAdmin: boolean('login_needs_admin').default(false).notNull(),
  lastFailedLoginAt: timestamp('last_failed_login_at'),
  /** Login berhasil terakhir (sesi dihapus saat Keluar, jadi tidak bisa jadi sumber). Untuk /admin/pengguna. */
  lastLoginAt: timestamp('last_login_at'),
})

export const session = pgTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expires_at').notNull(),
    token: text('token').notNull().unique(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at')
      .$onUpdate(() => new Date())
      .notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
  },
  (table) => [index('session_userId_idx').on(table.userId)],
)

export const account = pgTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at'),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
    scope: text('scope'),
    password: text('password'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at')
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index('account_userId_idx').on(table.userId)],
)

export const verification = pgTable(
  'verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index('verification_identifier_idx').on(table.identifier)],
)

// ---------------------------------------------------------------------------
// Data murid. Setiap murid milik satu guru (tabel `user`). Neon tidak punya RLS,
// jadi SETIAP query di server wajib memfilter teacherId dari sesi aktif.
// ---------------------------------------------------------------------------
export const STUDENT_STATUSES = ['active', 'archived'] as const
export type StudentStatus = (typeof STUDENT_STATUSES)[number]

export const students = pgTable(
  'students',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    teacherId: text('teacher_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    level: text('level'),
    target: text('target'),
    phone: text('phone'),
    notes: text('notes'),
    status: text('status', { enum: STUDENT_STATUSES }).notNull().default('active'),
    // Waktu diarsipkan; diisi saat arsip, dikosongkan saat dikembalikan. `status` tetap sumber utama.
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index('students_teacher_status_name_idx').on(table.teacherId, table.status, table.name),
    check('students_status_check', sql`${table.status} in ('active', 'archived')`),
  ],
)

// ---------------------------------------------------------------------------
// Sesi setoran harian. Sama seperti `students`: tanpa RLS, jadi setiap query wajib
// memfilter teacherId. Bahwa murid setoran milik guru yang sama dijamin di server
// (#/server/sessions → createSession mengecek kepemilikan murid sebelum insert).
// Catatan: FK komposit (student_id, teacher_id) sengaja tidak dipakai — drizzle-kit 0.31
// salah membaca pasangan unique+FK komposit dan push selalu gagal karenanya.
// ---------------------------------------------------------------------------
export const MATERIAL_TYPES = ['surah', 'jilid', 'halaman'] as const
export const ATTENDANCES = ['hadir', 'izin', 'alpha'] as const

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    teacherId: text('teacher_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    sessionDate: date('session_date', { mode: 'string' }).notNull().default(sql`CURRENT_DATE`),
    materialType: text('material_type', { enum: MATERIAL_TYPES }),
    materialDetail: text('material_detail'),
    readingScore: smallint('reading_score'),
    memorizationScore: smallint('memorization_score'),
    // Nilai tajwid rinci (opsional). tajwid_score = gabungan keduanya, dihitung server
    // (#/lib/score → combineTajwid): rata-rata dibulatkan, atau satu-satunya yang terisi.
    tajwidMakhraj: smallint('tajwid_makhraj'),
    tajwidHukum: smallint('tajwid_hukum'),
    tajwidScore: smallint('tajwid_score'),
    attendance: text('attendance', { enum: ATTENDANCES }).notNull().default('hadir'),
    readingNotes: text('reading_notes'),
    homework: text('homework'),
    // Breakdown aspek (#/lib/breakdown): nilai 0–100 & catatan per aspek, semuanya opsional.
    // Tajwid memakai tajwid_score di atas sebagai nilainya, jadi hanya punya kolom catatan.
    // arabic_score tidak lagi diisi (Bahasa Arab hanya catatan); kolomnya disimpan untuk data lama.
    ziyadahScore: smallint('ziyadah_score'),
    ziyadahNotes: text('ziyadah_notes'),
    murojaahScore: smallint('murojaah_score'),
    murojaahNotes: text('murojaah_notes'),
    // Materi yang diulang (opsional): keduanya terisi atau keduanya null.
    murojaahMaterialType: text('murojaah_material_type', { enum: MATERIAL_TYPES }),
    murojaahMaterialDetail: text('murojaah_material_detail'),
    tajwidNotes: text('tajwid_notes'),
    tahsinScore: smallint('tahsin_score'),
    tahsinNotes: text('tahsin_notes'),
    arabicScore: smallint('arabic_score'),
    arabicNotes: text('arabic_notes'),
    examPrepScore: smallint('exam_prep_score'),
    examPrepNotes: text('exam_prep_notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index('sessions_teacher_date_idx').on(table.teacherId, table.sessionDate.desc()),
    index('sessions_student_date_idx').on(table.studentId, table.sessionDate.desc()),
    check('sessions_material_type_check', sql`${table.materialType} in ('surah', 'jilid', 'halaman')`),
    check(
      'sessions_material_detail_check',
      sql`${table.materialDetail} is null or char_length(${table.materialDetail}) <= 200`,
    ),
    check('sessions_reading_score_check', sql`${table.readingScore} between 0 and 100`),
    check('sessions_memorization_score_check', sql`${table.memorizationScore} between 0 and 100`),
    check('sessions_tajwid_score_check', sql`${table.tajwidScore} between 0 and 100`),
    check('sessions_tajwid_makhraj_check', sql`${table.tajwidMakhraj} between 0 and 100`),
    check('sessions_tajwid_hukum_check', sql`${table.tajwidHukum} between 0 and 100`),
    check('sessions_attendance_check', sql`${table.attendance} in ('hadir', 'izin', 'alpha')`),
    check('sessions_ziyadah_score_check', sql`${table.ziyadahScore} between 0 and 100`),
    check('sessions_murojaah_score_check', sql`${table.murojaahScore} between 0 and 100`),
    check(
      'sessions_murojaah_material_check',
      sql`(${table.murojaahMaterialType} is null and ${table.murojaahMaterialDetail} is null) or (${table.murojaahMaterialType} is not null and ${table.murojaahMaterialDetail} is not null and ${table.murojaahMaterialType} in ('surah', 'jilid', 'halaman') and char_length(${table.murojaahMaterialDetail}) <= 200)`,
    ),
    check('sessions_tahsin_score_check', sql`${table.tahsinScore} between 0 and 100`),
    check('sessions_arabic_score_check', sql`${table.arabicScore} between 0 and 100`),
    check('sessions_exam_prep_score_check', sql`${table.examPrepScore} between 0 and 100`),
    check(
      'sessions_breakdown_notes_check',
      sql`coalesce(char_length(${table.ziyadahNotes}), 0) <= 500 and coalesce(char_length(${table.murojaahNotes}), 0) <= 500 and coalesce(char_length(${table.tajwidNotes}), 0) <= 500 and coalesce(char_length(${table.tahsinNotes}), 0) <= 500 and coalesce(char_length(${table.arabicNotes}), 0) <= 500 and coalesce(char_length(${table.examPrepNotes}), 0) <= 500`,
    ),
    // Murid yang hadir wajib punya nilai bacaan, hafalan, dan materi, atau isian breakdown aspek
    // mana pun (lihat hasBreakdownContent, #/lib/breakdown).
    check(
      'sessions_hadir_requires_scores',
      sql`${table.attendance} <> 'hadir' or (${table.readingScore} is not null and ${table.memorizationScore} is not null and ${table.materialType} is not null and ${table.materialDetail} is not null) or coalesce(${table.ziyadahScore}, ${table.murojaahScore}, ${table.tahsinScore}, ${table.examPrepScore}, ${table.tajwidMakhraj}, ${table.tajwidHukum}) is not null or coalesce(${table.ziyadahNotes}, ${table.murojaahNotes}, ${table.tajwidNotes}, ${table.tahsinNotes}, ${table.arabicNotes}, ${table.examPrepNotes}) is not null`,
    ),
  ],
)

// ---------------------------------------------------------------------------
// Pengaturan guru: satu baris per guru (teacher_id UNIQUE → tidak mungkin dua baris).
// Dibuat otomatis oleh getOrCreateSettings (#/server/settings) saat pertama dibutuhkan.
// - display_name: nama tampilan di laporan; null = belum diisi (laporan memakai username).
// - theme: 'light' | 'dark' | 'system' (bawaan: ikuti sistem).
// - last_backup_at: waktu terakhir guru mengunduh salinan data (ekspor JSON).
// ---------------------------------------------------------------------------
export const settings = pgTable(
  'settings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    teacherId: text('teacher_id')
      .notNull()
      .unique('settings_teacher_id_unique')
      .references(() => user.id, { onDelete: 'cascade' }),
    displayName: text('display_name'),
    theme: text('theme', { enum: THEMES }).notNull().default('system'),
    lastBackupAt: timestamp('last_backup_at', { withTimezone: true }),
  },
  (table) => [
    check('settings_theme_check', sql`${table.theme} in ('light', 'dark', 'system')`),
    check(
      'settings_display_name_check',
      sql`${table.displayName} is null or char_length(${table.displayName}) between 1 and ${sql.raw(String(DISPLAY_NAME_MAX))}`,
    ),
  ],
)

// Penghitung rate limit Better Auth (rateLimit.storage = 'database' di #/server/auth). Disimpan di
// database, bukan memori, karena di Vercel setiap instance serverless punya memori sendiri.
// Nama properti (key, count, lastRequest) wajib sama dengan yang dipakai Better Auth.
export const rateLimit = pgTable('rate_limit', {
  id: text('id').primaryKey(),
  key: text('key').notNull().unique(),
  count: integer('count').notNull(),
  lastRequest: bigint('last_request', { mode: 'number' }).notNull(),
})

// Catatan permintaan kode WhatsApp, untuk kuota anti-spam (lihat #/server/kuota-wa).
// Dicatat per PERMINTAAN, termasuk ke nomor yang tidak terdaftar, supaya kuota berlaku sama untuk
// semua nomor dan tidak membocorkan nomor mana yang terdaftar.
export const waOtpLog = pgTable(
  'wa_otp_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    phoneNumber: text('phone_number').notNull(),
    /** Guru yang meminta (hanya untuk verifikasi nomor; null untuk pemulihan kata sandi). */
    userId: text('user_id'),
    /** 'verifikasi' | 'pemulihan' */
    jenis: text('jenis').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('wa_otp_log_phone_created_idx').on(table.phoneNumber, table.createdAt),
    index('wa_otp_log_user_created_idx').on(table.userId, table.createdAt),
    index('wa_otp_log_created_idx').on(table.createdAt),
  ],
)
