import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import type {
  Attempt,
  CorrectOption,
  DjangoFileEntry,
  Olympiad,
  OlympiadStatus,
  PaymentStatus,
  Question,
  Registration,
  Student,
  TeacherUser,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface TeacherCredentials extends TeacherUser {
  passwordSalt: string;
  passwordHash: string;
}

interface DatabaseState {
  teacherCredentials?: TeacherCredentials;
  students: Student[];
  olympiads: Olympiad[];
  questions: Question[];
  registrations: Registration[];
  attempts: Attempt[];
}

const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'olympiad_db.json');

function hashPassword(password: string, salt = crypto.randomBytes(16).toString('hex')): {
  passwordSalt: string;
  passwordHash: string;
} {
  const passwordHash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { passwordSalt: salt, passwordHash };
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function defaultTeacherCredentials(): TeacherCredentials {
  const { passwordSalt, passwordHash } = hashPassword(process.env.TEACHER_PASSWORD || 'ustoz123');
  return {
    id: 'u-teacher-1',
    username: 'ustoz',
    fullName: 'Dilshod Karimov',
    passwordSalt,
    passwordHash,
  };
}

const activeTeacherTokens = new Set<string>();

function createSeedData(): DatabaseState {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  const hour = 60 * 60 * 1000;

  const students: Student[] = [
    {
      id: 'st-1',
      firstName: 'Ali',
      lastName: 'Valiyev',
      grade: 8,
      createdAt: new Date(now - 5 * day).toISOString(),
    },
    {
      id: 'st-2',
      firstName: 'Madina',
      lastName: 'Tursunova',
      grade: 7,
      createdAt: new Date(now - 4 * day).toISOString(),
    },
    {
      id: 'st-3',
      firstName: 'Jasur',
      lastName: 'Qodirov',
      grade: 10,
      createdAt: new Date(now - 3 * day).toISOString(),
    },
    {
      id: 'st-4',
      firstName: 'Sevara',
      lastName: 'Toshmatova',
      grade: 9,
      createdAt: new Date(now - 2 * day).toISOString(),
    },
  ];

  const olympiads: Olympiad[] = [
    {
      id: 'oly-math-1',
      title: 'Matematika Bahorgi Respublika Kubogi',
      subject: 'Matematika',
      description:
        'Algebra, geometriya va kombinatorika bo‘yicha 2 bosqichli ochiq maktab olimpiadasi.',
      rules:
        '1. Har bir ishtirokchi testni faqat 1 marta topshiradi.\n2. Kalkulyator va tashqi yordamdan foydalanish taqiqlanadi.\n3. Teng ballda kamroq vaqt sarflagan o‘quvchi yuqori o‘ringa chiqadi.',
      prizeInfo:
        '1–3-o‘rin sohiblariga Oltin, Kumush va Bronza diplomlari hamda elektron sertifikat.',
      minGrade: 6,
      maxGrade: 9,
      stagesCount: 2,
      questionsCount: 5,
      priceUzs: 0,
      durationMinutes: 45,
      status: 'active',
      startAt: new Date(now - 2 * day).toISOString(),
      endAt: new Date(now + 8 * day).toISOString(),
      isPublished: true,
      createdAt: new Date(now - 3 * day).toISOString(),
    },
    {
      id: 'oly-info-2',
      title: 'Informatika va Algoritmlar Grand-Prisi',
      subject: 'Informatika',
      description:
        'Algoritmik fikrlash, sanoq sistemalari, Python asoslari va murakkablik tahlili bo‘yicha musobaqa.',
      rules:
        '1. Test 2 bosqichdan iborat.\n2. Pullik musobaqa: to‘lov tasdiqlangach test ochiladi.\n3. Belgilangan vaqt tugaganda javoblar avtomatik saqlanadi.',
      prizeInfo:
        'Eng yaxshi natija ko‘rsatgan 5 nafar o‘quvchiga IT-akademiyada grant va sertifikat.',
      minGrade: 8,
      maxGrade: 11,
      stagesCount: 2,
      questionsCount: 4,
      priceUzs: 15000,
      durationMinutes: 60,
      status: 'active',
      startAt: new Date(now - 6 * hour).toISOString(),
      endAt: new Date(now + 6 * day).toISOString(),
      isPublished: true,
      createdAt: new Date(now - 2 * day).toISOString(),
    },
    {
      id: 'oly-eng-3',
      title: 'Ingliz tili: Academic Challenge',
      subject: 'Ingliz tili',
      description:
        'Use of English, Reading Comprehension va akademik so‘z boyligi bo‘yicha bellashuv.',
      rules:
        '1. Lug‘at va tarjimon dasturlardan foydalanish man etiladi.',
      prizeInfo:
        'Barcha ishtirokchilarga elektron sertifikat, g‘oliblarga I–III darajali diplom.',
      minGrade: 5,
      maxGrade: 8,
      stagesCount: 1,
      questionsCount: 4,
      priceUzs: 10000,
      durationMinutes: 40,
      status: 'upcoming',
      startAt: new Date(now + 3 * day).toISOString(),
      endAt: new Date(now + 10 * day).toISOString(),
      isPublished: true,
      createdAt: new Date(now - 1 * day).toISOString(),
    },
    {
      id: 'oly-logic-4',
      title: 'Mantiqiy Savollar Kuzgi Turniri',
      subject: 'Mantiqiy savollar',
      description:
        'Tezkor mantiqiy masalalar, sonli ketma-ketliklar va fazoviy fikrlash turniri.',
      rules:
        'Musobaqa yakunlangan. Barcha ishtirokchilar o‘z natijalari va umumiy reytingni ko‘rishlari mumkin.',
      prizeInfo:
        'Top-10 ishtirokchilarga faxriy yorliq.',
      minGrade: 5,
      maxGrade: 11,
      stagesCount: 1,
      questionsCount: 2,
      priceUzs: 0,
      durationMinutes: 30,
      status: 'finished',
      startAt: new Date(now - 15 * day).toISOString(),
      endAt: new Date(now - 5 * day).toISOString(),
      isPublished: true,
      createdAt: new Date(now - 18 * day).toISOString(),
    },
  ];

  const questions: Question[] = [
    {
      id: 'q-m-1',
      olympiadId: 'oly-math-1',
      stageNumber: 1,
      order: 1,
      text: 'Agar 3x + 7 = 28 tenglama berilgan bo‘lsa, x ning qiymatini toping.',
      optionA: '5',
      optionB: '6',
      optionC: '7',
      optionD: '8',
      correctOption: 'C',
      points: 5,
    },
    {
      id: 'q-m-2',
      olympiadId: 'oly-math-1',
      stageNumber: 1,
      order: 2,
      text: 'To‘g‘ri burchakli uchburchakning katetlari 6 sm va 8 sm ga teng. Gipotenuzasini toping.',
      optionA: '10 sm',
      optionB: '12 sm',
      optionC: '14 sm',
      optionD: '9 sm',
      correctOption: 'A',
      points: 5,
    },
    {
      id: 'q-m-3',
      olympiadId: 'oly-math-1',
      stageNumber: 1,
      order: 3,
      text: '1 dan 20 gacha bo‘lgan natural sonlar orasida nechta tub son bor?',
      optionA: '7 ta',
      optionB: '8 ta',
      optionC: '9 ta',
      optionD: '6 ta',
      correctOption: 'B',
      points: 5,
    },
    {
      id: 'q-m-4',
      olympiadId: 'oly-math-1',
      stageNumber: 2,
      order: 4,
      text: 'Soat 14:30 da soat va minut millari orasidagi kichik burchak necha gradusni tashkil etadi?',
      optionA: '90°',
      optionB: '105°',
      optionC: '115°',
      optionD: '120°',
      correctOption: 'B',
      points: 10,
    },
    {
      id: 'q-m-5',
      olympiadId: 'oly-math-1',
      stageNumber: 2,
      order: 5,
      text: 'Sinfdagi 30 nafar o‘quvchidan 18 nafari matematikaga, 15 nafari informatikaga qatnashadi. Har bir o‘quvchi kamida bitta to‘garakka borsa, ikkalasiga ham qatnashadiganlar nechta?',
      optionA: '2 ta',
      optionB: '3 ta',
      optionC: '4 ta',
      optionD: '5 ta',
      correctOption: 'B',
      points: 10,
    },
    {
      id: 'q-i-1',
      olympiadId: 'oly-info-2',
      stageNumber: 1,
      order: 1,
      text: 'Ikkilik sanoq sistemasidagi 10110 soni o‘nlik sanoq sistemasida nechaga teng?',
      optionA: '20',
      optionB: '22',
      optionC: '24',
      optionD: '18',
      correctOption: 'B',
      points: 10,
    },
    {
      id: 'q-i-2',
      olympiadId: 'oly-info-2',
      stageNumber: 1,
      order: 2,
      text: 'Python dasturlash tilida ro‘yxat (list) oxiriga bitta element qo‘shuvchi metod qaysi?',
      optionA: 'add()',
      optionB: 'push()',
      optionC: 'append()',
      optionD: 'extend_one()',
      correctOption: 'C',
      points: 10,
    },
    {
      id: 'q-i-3',
      olympiadId: 'oly-info-2',
      stageNumber: 2,
      order: 3,
      text: 'Tartiblangan massivda Binary Search algoritmining eng yomon holatdagi vaqt murakkabligi qanday?',
      optionA: 'O(n)',
      optionB: 'O(log n)',
      optionC: 'O(n log n)',
      optionD: 'O(1)',
      correctOption: 'B',
      points: 15,
    },
    {
      id: 'q-i-4',
      olympiadId: 'oly-info-2',
      stageNumber: 2,
      order: 4,
      text: '1 Kilobayt axborot nechta baytga teng?',
      optionA: '1000 bayt',
      optionB: '1024 bayt',
      optionC: '512 bayt',
      optionD: '2048 bayt',
      correctOption: 'B',
      points: 5,
    },
    {
      id: 'q-l-1',
      olympiadId: 'oly-logic-4',
      stageNumber: 1,
      order: 1,
      text: 'Ketma-ketlikni davom ettiring: 2, 6, 12, 20, 30, ...',
      optionA: '40',
      optionB: '42',
      optionC: '44',
      optionD: '38',
      correctOption: 'B',
      points: 10,
    },
    {
      id: 'q-l-2',
      olympiadId: 'oly-logic-4',
      stageNumber: 1,
      order: 2,
      text: 'Poygada siz 2-o‘rindagi yuguruvchini quvib o‘tdingiz. Endi nechanchi o‘rindasiz?',
      optionA: '1-o‘rinda',
      optionB: '2-o‘rinda',
      optionC: '3-o‘rinda',
      optionD: 'Aniqlab bo‘lmaydi',
      correctOption: 'B',
      points: 10,
    },
  ];

  const registrations: Registration[] = [
    {
      id: 'reg-1',
      olympiadId: 'oly-math-1',
      studentId: 'st-2',
      paymentStatus: 'free',
      receiptCode: '',
      registeredAt: new Date(now - 1 * day).toISOString(),
    },
    {
      id: 'reg-2',
      olympiadId: 'oly-math-1',
      studentId: 'st-4',
      paymentStatus: 'free',
      receiptCode: '',
      registeredAt: new Date(now - 20 * hour).toISOString(),
    },
    {
      id: 'reg-3',
      olympiadId: 'oly-info-2',
      studentId: 'st-3',
      paymentStatus: 'paid',
      receiptCode: 'PAYME-99412',
      registeredAt: new Date(now - 4 * hour).toISOString(),
    },
    {
      id: 'reg-4',
      olympiadId: 'oly-logic-4',
      studentId: 'st-1',
      paymentStatus: 'free',
      receiptCode: '',
      registeredAt: new Date(now - 10 * day).toISOString(),
    },
  ];

  const attempts: Attempt[] = [
    {
      id: 'att-1',
      registrationId: 'reg-1',
      olympiadId: 'oly-math-1',
      studentId: 'st-2',
      startedAt: new Date(now - 18 * hour).toISOString(),
      finishedAt: new Date(now - 18 * hour + 740000).toISOString(),
      score: 35,
      maxScore: 35,
      durationSeconds: 740,
      isSubmitted: true,
      answers: { 'q-m-1': 'C', 'q-m-2': 'A', 'q-m-3': 'B', 'q-m-4': 'B', 'q-m-5': 'B' },
    },
    {
      id: 'att-2',
      registrationId: 'reg-2',
      olympiadId: 'oly-math-1',
      studentId: 'st-4',
      startedAt: new Date(now - 10 * hour).toISOString(),
      finishedAt: new Date(now - 10 * hour + 865000).toISOString(),
      score: 25,
      maxScore: 35,
      durationSeconds: 865,
      isSubmitted: true,
      answers: { 'q-m-1': 'C', 'q-m-2': 'A', 'q-m-3': 'B', 'q-m-4': 'A', 'q-m-5': 'B' },
    },
    {
      id: 'att-3',
      registrationId: 'reg-3',
      olympiadId: 'oly-info-2',
      studentId: 'st-3',
      startedAt: new Date(now - 3 * hour).toISOString(),
      finishedAt: new Date(now - 3 * hour + 610000).toISOString(),
      score: 40,
      maxScore: 40,
      durationSeconds: 610,
      isSubmitted: true,
      answers: { 'q-i-1': 'B', 'q-i-2': 'C', 'q-i-3': 'B', 'q-i-4': 'B' },
    },
    {
      id: 'att-4',
      registrationId: 'reg-4',
      olympiadId: 'oly-logic-4',
      studentId: 'st-1',
      startedAt: new Date(now - 9 * day).toISOString(),
      finishedAt: new Date(now - 9 * day + 420000).toISOString(),
      score: 20,
      maxScore: 20,
      durationSeconds: 420,
      isSubmitted: true,
      answers: { 'q-l-1': 'B', 'q-l-2': 'B' },
    },
  ];

  return {
    teacherCredentials: defaultTeacherCredentials(),
    students,
    olympiads,
    questions,
    registrations,
    attempts,
  };
}

function loadDB(): DatabaseState {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const seeded = createSeedData();
    fs.writeFileSync(DB_FILE, JSON.stringify(seeded, null, 2), 'utf-8');
    return seeded;
  }
  const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8')) as Partial<DatabaseState>;
  if (!Array.isArray(parsed.students)) {
    const seeded = createSeedData();
    fs.writeFileSync(DB_FILE, JSON.stringify(seeded, null, 2), 'utf-8');
    return seeded;
  }
  if (!parsed.teacherCredentials) {
    parsed.teacherCredentials = defaultTeacherCredentials();
    fs.writeFileSync(DB_FILE, JSON.stringify(parsed, null, 2), 'utf-8');
  }
  return parsed as DatabaseState;
}

function saveDB(state: DatabaseState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

function enrichOlympiad(o: Olympiad, db: DatabaseState): Olympiad {
  return {
    ...o,
    participantsCount: db.registrations.filter((r) => r.olympiadId === o.id).length,
    actualQuestionsCount: db.questions.filter((q) => q.olympiadId === o.id).length,
  };
}

function requireTeacher(req: express.Request, res: express.Response, next: express.NextFunction) {
  const token = req.header('x-teacher-token') || '';
  if (!token || !activeTeacherTokens.has(token)) {
    return res.status(401).json({ error: 'O‘qituvchi sifatida tizimga kirish talab qilinadi.' });
  }
  next();
}

function walkDjangoDir(dir: string, root: string, out: DjangoFileEntry[]): void {
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (entry.name === '__pycache__' || entry.name.endsWith('.pyc') || entry.name === 'db.sqlite3') {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkDjangoDir(full, root, out);
    } else {
      const rel = path.relative(root, full).replace(/\\/g, '/');
      out.push({
        path: rel,
        content: fs.readFileSync(full, 'utf-8'),
      });
    }
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  // Teacher Auth
  app.post('/api/teacher/login', (req, res) => {
    const { username, password } = req.body as { username?: string; password?: string };
    const db = loadDB();
    const creds = db.teacherCredentials || defaultTeacherCredentials();
    if (
      username?.trim() === creds.username &&
      typeof password === 'string' &&
      verifyPassword(password, creds.passwordSalt, creds.passwordHash)
    ) {
      const token = `tch-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      activeTeacherTokens.add(token);
      return res.json({
        token,
        teacher: {
          id: creds.id,
          username: creds.username,
          fullName: creds.fullName,
        },
      });
    }
    return res.status(401).json({ error: 'Login yoki parol noto‘g‘ri.' });
  });

  app.put('/api/teacher/credentials', requireTeacher, (req, res) => {
    const { currentPassword, newUsername, newPassword } = req.body as {
      currentPassword?: string;
      newUsername?: string;
      newPassword?: string;
    };
    const db = loadDB();
    const creds = db.teacherCredentials || defaultTeacherCredentials();

    if (!currentPassword || !verifyPassword(currentPassword, creds.passwordSalt, creds.passwordHash)) {
      return res.status(400).json({ error: 'Joriy parol noto‘g‘ri.' });
    }

    const cleanUsername = (newUsername ?? creds.username).trim();
    if (cleanUsername.length < 3) {
      return res.status(400).json({ error: 'Login kamida 3 ta belgidan iborat bo‘lishi kerak.' });
    }

    let nextSalt = creds.passwordSalt;
    let nextHash = creds.passwordHash;
    if (newPassword && newPassword.length > 0) {
      if (newPassword.length < 4) {
        return res.status(400).json({ error: 'Yangi parol kamida 4 ta belgidan iborat bo‘lishi kerak.' });
      }
      const hashed = hashPassword(newPassword);
      nextSalt = hashed.passwordSalt;
      nextHash = hashed.passwordHash;
    }

    db.teacherCredentials = {
      ...creds,
      username: cleanUsername,
      passwordSalt: nextSalt,
      passwordHash: nextHash,
    };
    saveDB(db);

    res.json({
      teacher: {
        id: db.teacherCredentials.id,
        username: db.teacherCredentials.username,
        fullName: db.teacherCredentials.fullName,
      },
    });
  });

  app.post('/api/teacher/logout', (req, res) => {
    const token = req.header('x-teacher-token') || '';
    if (token) activeTeacherTokens.delete(token);
    res.json({ ok: true });
  });

  // Teacher: Students Roster CRUD (only firstName, lastName, grade)
  app.get('/api/students', requireTeacher, (_req, res) => {
    const db = loadDB();
    res.json(
      [...db.students].sort((a, b) => a.grade - b.grade || a.lastName.localeCompare(b.lastName)),
    );
  });

  app.post('/api/students', requireTeacher, (req, res) => {
    const { firstName, lastName, grade } = req.body as {
      firstName?: string;
      lastName?: string;
      grade?: number;
    };
    if (!firstName?.trim() || !lastName?.trim() || !grade) {
      return res.status(400).json({ error: 'Ism, familiya va sinf majburiy.' });
    }
    const gr = Number(grade);
    if (gr < 1 || gr > 11) {
      return res.status(400).json({ error: 'Sinf 1 dan 11 gacha bo‘lishi kerak.' });
    }
    const db = loadDB();
    const duplicate = db.students.find(
      (s) =>
        s.firstName.toLowerCase() === firstName.trim().toLowerCase() &&
        s.lastName.toLowerCase() === lastName.trim().toLowerCase() &&
        s.grade === gr,
    );
    if (duplicate) {
      return res.status(409).json({ error: 'Ushbu ism, familiya va sinfdagi o‘quvchi bazada mavjud.' });
    }
    const created: Student = {
      id: `st-${Date.now()}`,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      grade: gr,
      createdAt: new Date().toISOString(),
    };
    db.students.push(created);
    saveDB(db);
    res.status(201).json(created);
  });

  app.delete('/api/students/:id', requireTeacher, (req, res) => {
    const db = loadDB();
    db.students = db.students.filter((s) => s.id !== req.params.id);
    saveDB(db);
    res.json({ ok: true });
  });

  app.get('/api/teacher/recent-results', requireTeacher, (_req, res) => {
    const db = loadDB();
    const rows = db.attempts
      .filter((a) => a.isSubmitted)
      .sort(
        (a, b) =>
          new Date(b.finishedAt || 0).getTime() - new Date(a.finishedAt || 0).getTime(),
      )
      .slice(0, 30)
      .map((att) => {
        const st = db.students.find((s) => s.id === att.studentId);
        const oly = db.olympiads.find((o) => o.id === att.olympiadId);
        return {
          id: att.id,
          studentName: st ? `${st.firstName} ${st.lastName}` : 'O‘quvchi',
          grade: st?.grade ?? 0,
          contestTitle: oly?.title ?? 'Musobaqa',
          score: att.score,
          maxScore: att.maxScore,
          durationSeconds: att.durationSeconds,
        };
      });
    res.json(rows);
  });

  app.delete('/api/attempts/:id', requireTeacher, (req, res) => {
    const db = loadDB();
    const before = db.attempts.length;
    db.attempts = db.attempts.filter((a) => a.id !== req.params.id);
    if (db.attempts.length === before) {
      return res.status(404).json({ error: 'Test natijasi topilmadi.' });
    }
    saveDB(db);
    res.json({ ok: true });
  });

  // Public Olympiads Read
  app.get('/api/olympiads', (_req, res) => {
    const db = loadDB();
    const items = db.olympiads
      .map((o) => enrichOlympiad(o, db))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json(items);
  });

  app.get('/api/olympiads/:id', (req, res) => {
    const db = loadDB();
    const found = db.olympiads.find((o) => o.id === req.params.id);
    if (!found) return res.status(404).json({ error: 'Musobaqa topilmadi.' });
    const questions = db.questions
      .filter((q) => q.olympiadId === found.id)
      .sort((a, b) => a.stageNumber - b.stageNumber || a.order - b.order);
    res.json({
      olympiad: enrichOlympiad(found, db),
      questionsCount: questions.length,
    });
  });

  // Teacher Olympiads CRUD
  app.post('/api/olympiads', requireTeacher, (req, res) => {
    const body = req.body as Partial<Olympiad>;
    if (!body.title?.trim() || !body.subject?.trim()) {
      return res.status(400).json({ error: 'Musobaqa nomi va fani majburiy.' });
    }
    const minG = Number(body.minGrade ?? 5);
    const maxG = Number(body.maxGrade ?? 9);
    if (minG > maxG) {
      return res.status(400).json({ error: 'Boshlang‘ich sinf yakuniy sinfdan katta bo‘lmasligi kerak.' });
    }
    const db = loadDB();
    const created: Olympiad = {
      id: `oly-${Date.now()}`,
      title: body.title.trim(),
      subject: body.subject.trim(),
      description: body.description?.trim() || '',
      rules: body.rules?.trim() || 'Halol qatnashish talab etiladi.',
      prizeInfo: body.prizeInfo?.trim() || 'Elektron sertifikat va diplom.',
      minGrade: minG,
      maxGrade: maxG,
      stagesCount: Math.max(1, Number(body.stagesCount ?? 1)),
      questionsCount: Math.max(1, Number(body.questionsCount ?? 10)),
      priceUzs: Math.max(0, Number(body.priceUzs ?? 0)),
      durationMinutes: Math.max(5, Number(body.durationMinutes ?? 45)),
      status: (body.status as OlympiadStatus) || 'active',
      startAt: body.startAt ? new Date(body.startAt).toISOString() : new Date().toISOString(),
      endAt: body.endAt
        ? new Date(body.endAt).toISOString()
        : new Date(Date.now() + 7 * 86400000).toISOString(),
      isPublished: true,
      createdAt: new Date().toISOString(),
    };
    db.olympiads.unshift(created);
    saveDB(db);
    res.status(201).json(enrichOlympiad(created, db));
  });

  app.put('/api/olympiads/:id', requireTeacher, (req, res) => {
    const db = loadDB();
    const idx = db.olympiads.findIndex((o) => o.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Musobaqa topilmadi.' });
    const body = req.body as Partial<Olympiad>;
    const current = db.olympiads[idx];
    const minG = Number(body.minGrade ?? current.minGrade);
    const maxG = Number(body.maxGrade ?? current.maxGrade);
    if (minG > maxG) {
      return res.status(400).json({ error: 'Boshlang‘ich sinf yakuniy sinfdan katta bo‘lmasligi kerak.' });
    }
    const updated: Olympiad = {
      ...current,
      ...body,
      id: current.id,
      minGrade: minG,
      maxGrade: maxG,
      stagesCount: Number(body.stagesCount ?? current.stagesCount),
      questionsCount: Number(body.questionsCount ?? current.questionsCount),
      priceUzs: Math.max(0, Number(body.priceUzs ?? current.priceUzs)),
      durationMinutes: Math.max(5, Number(body.durationMinutes ?? current.durationMinutes)),
      status: (body.status as OlympiadStatus) || current.status,
    };
    db.olympiads[idx] = updated;
    saveDB(db);
    res.json(enrichOlympiad(updated, db));
  });

  app.delete('/api/olympiads/:id', requireTeacher, (req, res) => {
    const db = loadDB();
    db.olympiads = db.olympiads.filter((o) => o.id !== req.params.id);
    db.questions = db.questions.filter((q) => q.olympiadId !== req.params.id);
    db.registrations = db.registrations.filter((r) => r.olympiadId !== req.params.id);
    db.attempts = db.attempts.filter((a) => a.olympiadId !== req.params.id);
    saveDB(db);
    res.json({ ok: true });
  });

  // Questions CRUD (Teacher)
  app.get('/api/olympiads/:id/questions', requireTeacher, (req, res) => {
    const db = loadDB();
    const items = db.questions
      .filter((q) => q.olympiadId === req.params.id)
      .sort((a, b) => a.stageNumber - b.stageNumber || a.order - b.order);
    res.json(items);
  });

  app.post('/api/olympiads/:id/questions', requireTeacher, (req, res) => {
    const db = loadDB();
    const olympiad = db.olympiads.find((o) => o.id === req.params.id);
    if (!olympiad) return res.status(404).json({ error: 'Musobaqa topilmadi.' });
    const body = req.body as Partial<Question>;
    if (!body.text || !body.optionA || !body.optionB || !body.optionC || !body.optionD) {
      return res.status(400).json({ error: 'Savol matni va barcha 4 ta variant to‘ldirilishi shart.' });
    }
    const existingCount = db.questions.filter((q) => q.olympiadId === olympiad.id).length;
    const newQ: Question = {
      id: `q-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      olympiadId: olympiad.id,
      stageNumber: Math.max(1, Number(body.stageNumber ?? 1)),
      order: Math.max(1, Number(body.order ?? existingCount + 1)),
      text: body.text.trim(),
      optionA: body.optionA.trim(),
      optionB: body.optionB.trim(),
      optionC: body.optionC.trim(),
      optionD: body.optionD.trim(),
      correctOption: (body.correctOption as CorrectOption) || 'A',
      points: Math.max(1, Number(body.points ?? 5)),
    };
    db.questions.push(newQ);
    saveDB(db);
    res.status(201).json(newQ);
  });

  app.delete('/api/questions/:id', requireTeacher, (req, res) => {
    const db = loadDB();
    db.questions = db.questions.filter((q) => q.id !== req.params.id);
    saveDB(db);
    res.json({ ok: true });
  });

  // Strict 2-Step Student Entry Verification + Payment Check
  app.post('/api/olympiads/:id/entry', (req, res) => {
    const { firstName, lastName, grade } = req.body as {
      firstName?: string;
      lastName?: string;
      grade?: number;
    };
    const db = loadDB();
    const contest = db.olympiads.find((o) => o.id === req.params.id);
    if (!contest) return res.status(404).json({ error: 'Musobaqa topilmadi.' });

    const fn = (firstName || '').trim().toLowerCase();
    const ln = (lastName || '').trim().toLowerCase();
    const gr = Number(grade);

    // 1-tekshiruv: Student jadvalidan case-insensitive qidirish
    const student = db.students.find(
      (s) =>
        s.firstName.trim().toLowerCase() === fn &&
        s.lastName.trim().toLowerCase() === ln &&
        s.grade === gr,
    );

    if (!student) {
      return res.status(404).json({
        error: 'Sizning ism, familiya va sinfingiz o‘qituvchi bazasida topilmadi.',
      });
    }

    // 2-tekshiruv: min_grade <= student.grade <= max_grade
    if (student.grade < contest.minGrade || student.grade > contest.maxGrade) {
      return res.status(403).json({
        error: `Ushbu musobaqa faqat ${contest.minGrade}–${contest.maxGrade}-sinflar uchun. Sizning sinfingiz (${student.grade}-sinf) mos kelmaydi.`,
      });
    }

    if (contest.status !== 'active') {
      return res.status(400).json({
        error: `Ushbu musobaqa hozir faol emas. Faqat faol musobaqalarda test ishlash mumkin.`,
      });
    }

    let reg = db.registrations.find(
      (r) => r.olympiadId === contest.id && r.studentId === student.id,
    );
    if (!reg) {
      reg = {
        id: `reg-${Date.now()}`,
        olympiadId: contest.id,
        studentId: student.id,
        paymentStatus: contest.priceUzs === 0 ? 'free' : 'pending',
        receiptCode: '',
        registeredAt: new Date().toISOString(),
      };
      db.registrations.push(reg);
      saveDB(db);
    }

    const attempt =
      db.attempts.find((a) => a.olympiadId === contest.id && a.studentId === student.id && a.isSubmitted) ||
      null;

    // Return sanitized questions (without correctOption) only if payment is settled
    const canTake = reg.paymentStatus === 'free' || reg.paymentStatus === 'paid';
    const questions = canTake
      ? db.questions
          .filter((q) => q.olympiadId === contest.id)
          .sort((a, b) => a.stageNumber - b.stageNumber || a.order - b.order)
          .map(({ correctOption: _hidden, ...rest }) => rest)
      : [];

    res.json({
      student,
      registration: reg,
      attempt,
      questions,
    });
  });

  app.post('/api/registrations/:id/pay', (req, res) => {
    const { method, receiptCode } = req.body as { method?: string; receiptCode?: string };
    const db = loadDB();
    const reg = db.registrations.find((r) => r.id === req.params.id);
    if (!reg) return res.status(404).json({ error: 'Ariza topilmadi.' });
    reg.paymentStatus = 'paid';
    reg.receiptCode =
      receiptCode?.trim() || `${(method || 'PAYME').toUpperCase()}-${Math.floor(10000 + Math.random() * 89999)}`;
    saveDB(db);

    const questions = db.questions
      .filter((q) => q.olympiadId === reg.olympiadId)
      .sort((a, b) => a.stageNumber - b.stageNumber || a.order - b.order)
      .map(({ correctOption: _hidden, ...rest }) => rest);

    res.json({ registration: reg, questions });
  });

  app.patch('/api/registrations/:id/status', requireTeacher, (req, res) => {
    const { paymentStatus } = req.body as { paymentStatus: PaymentStatus };
    const db = loadDB();
    const reg = db.registrations.find((r) => r.id === req.params.id);
    if (!reg) return res.status(404).json({ error: 'Ariza topilmadi.' });
    reg.paymentStatus = paymentStatus;
    saveDB(db);
    res.json(reg);
  });

  app.post('/api/olympiads/:id/submit', (req, res) => {
    const { studentId, answers, durationSeconds } = req.body as {
      studentId: string;
      answers: Record<string, CorrectOption>;
      durationSeconds: number;
    };
    const db = loadDB();
    const contest = db.olympiads.find((o) => o.id === req.params.id);
    if (!contest) return res.status(404).json({ error: 'Musobaqa topilmadi.' });
    const student = db.students.find((s) => s.id === studentId);
    if (!student) return res.status(404).json({ error: 'O‘quvchi topilmadi.' });

    const reg = db.registrations.find(
      (r) => r.olympiadId === contest.id && r.studentId === student.id,
    );
    if (!reg || reg.paymentStatus === 'pending') {
      return res.status(400).json({ error: 'Test topshirish uchun to‘lov tasdiqlanmagan.' });
    }

    const existing = db.attempts.find(
      (a) => a.olympiadId === contest.id && a.studentId === student.id && a.isSubmitted,
    );
    if (existing) {
      return res.json(existing);
    }

    const qs = db.questions.filter((q) => q.olympiadId === contest.id);
    let score = 0;
    let maxScore = 0;
    for (const q of qs) {
      maxScore += q.points;
      if (answers && answers[q.id] === q.correctOption) {
        score += q.points;
      }
    }

    const attempt: Attempt = {
      id: `att-${Date.now()}`,
      registrationId: reg.id,
      olympiadId: contest.id,
      studentId: student.id,
      startedAt: new Date(Date.now() - (durationSeconds || 60) * 1000).toISOString(),
      finishedAt: new Date().toISOString(),
      score,
      maxScore,
      durationSeconds: Math.max(1, Math.min(durationSeconds || 1, contest.durationMinutes * 60)),
      isSubmitted: true,
      answers: answers || {},
    };
    db.attempts.push(attempt);
    saveDB(db);
    res.status(201).json(attempt);
  });

  app.get('/api/olympiads/:id/participants', requireTeacher, (req, res) => {
    const db = loadDB();
    const regs = db.registrations.filter((r) => r.olympiadId === req.params.id);
    const rows = regs
      .map((reg) => {
        const student = db.students.find((s) => s.id === reg.studentId);
        const attempt = db.attempts.find((a) => a.registrationId === reg.id && a.isSubmitted) || null;
        return student ? { registration: reg, student, attempt } : null;
      })
      .filter(Boolean);
    res.json(rows);
  });

  app.get('/api/olympiads/:id/leaderboard', (req, res) => {
    const db = loadDB();
    const submitted = db.attempts
      .filter((a) => a.olympiadId === req.params.id && a.isSubmitted)
      .sort((a, b) => b.score - a.score || a.durationSeconds - b.durationSeconds);

    const rows = submitted.map((att, idx) => {
      const student = db.students.find((s) => s.id === att.studentId);
      return {
        rank: idx + 1,
        studentName: student ? `${student.firstName} ${student.lastName}` : 'O‘quvchi',
        grade: student?.grade ?? 0,
        score: att.score,
        maxScore: att.maxScore,
        durationSeconds: att.durationSeconds,
        finishedAt: att.finishedAt,
        studentId: att.studentId,
      };
    });
    res.json(rows);
  });

  app.get('/api/django-files', (_req, res) => {
    const djangoRoot = path.join(__dirname, 'django_olympiad');
    const files: DjangoFileEntry[] = [];
    walkDjangoDir(djangoRoot, djangoRoot, files);
    res.json(files);
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kelajak Markazi Olimpiadasi server listening on http://localhost:${PORT}`);
  });
}

startServer();
