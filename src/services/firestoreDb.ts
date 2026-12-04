import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { signInWithPopup, signOut } from 'firebase/auth';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import type {
  Attempt,
  CorrectOption,
  LeaderboardRow,
  Olympiad,
  OlympiadStatus,
  ParticipantRow,
  PaymentStatus,
  Question,
  RecentResultRow,
  Registration,
  Student,
  TeacherUser,
} from '../types';

const TEACHER_SESSION_KEY = 'km_teacher_session_v1';

interface TeacherAuthDoc {
  id: string;
  username: string;
  fullName: string;
  passwordSalt: string;
  passwordHash: string;
  updatedAt: unknown;
}

function tsToIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function randomHex(bytes = 16): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hashPasswordClient(password: string, salt = randomHex(16)): Promise<{
  passwordSalt: string;
  passwordHash: string;
}> {
  const passwordHash = await sha256Hex(`${salt}:${password}`);
  return { passwordSalt: salt, passwordHash };
}

async function verifyPasswordClient(password: string, salt: string, expectedHash: string): Promise<boolean> {
  const derived = await sha256Hex(`${salt}:${password}`);
  return derived === expectedHash;
}

export async function computeStudentLookupId(
  firstName: string,
  lastName: string,
  grade: number,
): Promise<string> {
  const norm = `${firstName.trim().toLowerCase()}|${lastName.trim().toLowerCase()}|${grade}`;
  const hash = await sha256Hex(norm);
  return `lk_${hash.slice(0, 48)}`;
}

function safeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// Teacher local session persistence (works alongside Firebase Auth persistence)
export function getSavedTeacherSession(): TeacherUser | null {
  try {
    const raw = localStorage.getItem(TEACHER_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TeacherUser;
    if (parsed && parsed.id && parsed.username) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function saveTeacherSession(teacher: TeacherUser | null): void {
  try {
    if (!teacher) {
      localStorage.removeItem(TEACHER_SESSION_KEY);
    } else {
      localStorage.setItem(TEACHER_SESSION_KEY, JSON.stringify(teacher));
    }
  } catch {
    // Ignore storage quota issues
  }
}

export async function signInTeacherWithGoogle(): Promise<void> {
  const cred = await signInWithPopup(auth, googleProvider);
  if (cred.user?.uid && cred.user.email) {
    try {
      const adminRef = doc(db, 'admins', cred.user.uid);
      const adminSnap = await getDoc(adminRef);
      if (!adminSnap.exists()) {
        await setDoc(adminRef, {
          uid: cred.user.uid,
          email: cred.user.email,
          createdAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-bootstrapped Google account cannot self-register as admin
    }
  }
}

export async function ensureFirestoreSeeded(): Promise<void> {
  if (!auth.currentUser) return;
  const seedRef = doc(db, 'settings', 'seed_meta');
  let seedSnap;
  try {
    seedSnap = await getDoc(seedRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'settings/seed_meta');
  }
  if (seedSnap.exists()) return;

  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  const hour = 60 * 60 * 1000;

  const { passwordSalt, passwordHash } = await hashPasswordClient('ustoz123');

  const seedStudents = [
    { id: 'st-1', firstName: 'Ali', lastName: 'Valiyev', grade: 8 },
    { id: 'st-2', firstName: 'Madina', lastName: 'Tursunova', grade: 7 },
    { id: 'st-3', firstName: 'Jasur', lastName: 'Qodirov', grade: 10 },
    { id: 'st-4', firstName: 'Sevara', lastName: 'Toshmatova', grade: 9 },
  ];

  const seedOlympiads: Omit<Olympiad, 'createdAt'>[] = [
    {
      id: 'oly-math-1',
      title: 'Matematika Bahorgi Respublika Kubogi',
      subject: 'Matematika',
      description: 'Algebra, geometriya va kombinatorika bo‘yicha 2 bosqichli ochiq maktab olimpiadasi.',
      rules:
        '1. Har bir ishtirokchi testni faqat 1 marta topshiradi.\n2. Kalkulyator va tashqi yordamdan foydalanish taqiqlanadi.\n3. Teng ballda kamroq vaqt sarflagan o‘quvchi yuqori o‘ringa chiqadi.',
      prizeInfo: '1–3-o‘rin sohiblariga Oltin, Kumush va Bronza diplomlari hamda elektron sertifikat.',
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
      participantsCount: 2,
      actualQuestionsCount: 5,
    },
    {
      id: 'oly-info-2',
      title: 'Informatika va Algoritmlar Grand-Prisi',
      subject: 'Informatika',
      description: 'Algoritmik fikrlash, sanoq sistemalari, Python asoslari va murakkablik tahlili bo‘yicha musobaqa.',
      rules:
        '1. Test 2 bosqichdan iborat.\n2. Pullik musobaqa: to‘lov tasdiqlangach test ochiladi.\n3. Belgilangan vaqt tugaganda javoblar avtomatik saqlanadi.',
      prizeInfo: 'Eng yaxshi natija ko‘rsatgan 5 nafar o‘quvchiga IT-akademiyada grant va sertifikat.',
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
      participantsCount: 1,
      actualQuestionsCount: 4,
    },
    {
      id: 'oly-eng-3',
      title: 'Ingliz tili: Academic Challenge',
      subject: 'Ingliz tili',
      description: 'Use of English, Reading Comprehension va akademik so‘z boyligi bo‘yicha bellashuv.',
      rules: '1. Lug‘at va tarjimon dasturlardan foydalanish man etiladi.',
      prizeInfo: 'Barcha ishtirokchilarga elektron sertifikat, g‘oliblarga I–III darajali diplom.',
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
      participantsCount: 0,
      actualQuestionsCount: 0,
    },
    {
      id: 'oly-logic-4',
      title: 'Mantiqiy Savollar Kuzgi Turniri',
      subject: 'Mantiqiy savollar',
      description: 'Tezkor mantiqiy masalalar, sonli ketma-ketliklar va fazoviy fikrlash turniri.',
      rules: 'Musobaqa yakunlangan. Barcha ishtirokchilar o‘z natijalari va umumiy reytingni ko‘rishlari mumkin.',
      prizeInfo: 'Top-10 ishtirokchilarga faxriy yorliq.',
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
      participantsCount: 1,
      actualQuestionsCount: 2,
    },
  ];

  const seedQuestions: Omit<Question, 'createdAt'>[] = [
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

  try {
    // Batch 1: teacher_auth + olympiads + students + studentLookup
    const b1 = writeBatch(db);
    b1.set(doc(db, 'settings', 'teacher_auth'), {
      id: 'u-teacher-1',
      username: 'ustoz',
      fullName: 'Dilshod Karimov',
      passwordSalt,
      passwordHash,
      updatedAt: serverTimestamp(),
    });

    for (const o of seedOlympiads) {
      b1.set(doc(db, 'olympiads', o.id), {
        ...o,
        participantsCount: o.participantsCount ?? 0,
        actualQuestionsCount: o.actualQuestionsCount ?? 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const st of seedStudents) {
      const lookupId = await computeStudentLookupId(st.firstName, st.lastName, st.grade);
      b1.set(doc(db, 'students', st.id), {
        id: st.id,
        firstName: st.firstName,
        lastName: st.lastName,
        grade: st.grade,
        lookupId,
        createdAt: serverTimestamp(),
      });
      b1.set(doc(db, 'studentLookup', lookupId), {
        studentId: st.id,
        firstName: st.firstName,
        lastName: st.lastName,
        grade: st.grade,
        active: true,
        createdAt: serverTimestamp(),
      });
    }
    await b1.commit();

    // Batch 2: questions + registrations
    const b2 = writeBatch(db);
    for (const q of seedQuestions) {
      b2.set(doc(db, 'olympiads', q.olympiadId, 'questions', q.id), {
        ...q,
        olympiadPublished: true,
        createdAt: serverTimestamp(),
      });
    }

    const seedRegs = [
      {
        id: 'reg_oly-math-1_st-2',
        olympiadId: 'oly-math-1',
        studentId: 'st-2',
        studentName: 'Madina Tursunova',
        studentGrade: 7,
        paymentStatus: 'free',
        receiptCode: '',
      },
      {
        id: 'reg_oly-math-1_st-4',
        olympiadId: 'oly-math-1',
        studentId: 'st-4',
        studentName: 'Sevara Toshmatova',
        studentGrade: 9,
        paymentStatus: 'free',
        receiptCode: '',
      },
      {
        id: 'reg_oly-info-2_st-3',
        olympiadId: 'oly-info-2',
        studentId: 'st-3',
        studentName: 'Jasur Qodirov',
        studentGrade: 10,
        paymentStatus: 'paid',
        receiptCode: 'PAYME-99412',
      },
      {
        id: 'reg_oly-logic-4_st-1',
        olympiadId: 'oly-logic-4',
        studentId: 'st-1',
        studentName: 'Ali Valiyev',
        studentGrade: 8,
        paymentStatus: 'free',
        receiptCode: '',
      },
    ];
    for (const reg of seedRegs) {
      b2.set(doc(db, 'registrations', reg.id), {
        ...reg,
        registeredAt: serverTimestamp(),
      });
    }
    await b2.commit();

    // Batch 3: attempts + seed_meta
    const b3 = writeBatch(db);
    const seedAttempts = [
      {
        id: 'att_oly-math-1_st-2',
        registrationId: 'reg_oly-math-1_st-2',
        olympiadId: 'oly-math-1',
        contestTitle: 'Matematika Bahorgi Respublika Kubogi',
        studentId: 'st-2',
        studentName: 'Madina Tursunova',
        studentGrade: 7,
        startedAt: new Date(now - 18 * hour).toISOString(),
        score: 35,
        maxScore: 35,
        durationSeconds: 740,
        isSubmitted: true,
        answers: { 'q-m-1': 'C', 'q-m-2': 'A', 'q-m-3': 'B', 'q-m-4': 'B', 'q-m-5': 'B' },
      },
      {
        id: 'att_oly-math-1_st-4',
        registrationId: 'reg_oly-math-1_st-4',
        olympiadId: 'oly-math-1',
        contestTitle: 'Matematika Bahorgi Respublika Kubogi',
        studentId: 'st-4',
        studentName: 'Sevara Toshmatova',
        studentGrade: 9,
        startedAt: new Date(now - 10 * hour).toISOString(),
        score: 25,
        maxScore: 35,
        durationSeconds: 865,
        isSubmitted: true,
        answers: { 'q-m-1': 'C', 'q-m-2': 'A', 'q-m-3': 'B', 'q-m-4': 'A', 'q-m-5': 'B' },
      },
      {
        id: 'att_oly-info-2_st-3',
        registrationId: 'reg_oly-info-2_st-3',
        olympiadId: 'oly-info-2',
        contestTitle: 'Informatika va Algoritmlar Grand-Prisi',
        studentId: 'st-3',
        studentName: 'Jasur Qodirov',
        studentGrade: 10,
        startedAt: new Date(now - 3 * hour).toISOString(),
        score: 40,
        maxScore: 40,
        durationSeconds: 610,
        isSubmitted: true,
        answers: { 'q-i-1': 'B', 'q-i-2': 'C', 'q-i-3': 'B', 'q-i-4': 'B' },
      },
      {
        id: 'att_oly-logic-4_st-1',
        registrationId: 'reg_oly-logic-4_st-1',
        olympiadId: 'oly-logic-4',
        contestTitle: 'Mantiqiy Savollar Kuzgi Turniri',
        studentId: 'st-1',
        studentName: 'Ali Valiyev',
        studentGrade: 8,
        startedAt: new Date(now - 9 * day).toISOString(),
        score: 20,
        maxScore: 20,
        durationSeconds: 420,
        isSubmitted: true,
        answers: { 'q-l-1': 'B', 'q-l-2': 'B' },
      },
    ];
    for (const att of seedAttempts) {
      b3.set(doc(db, 'attempts', att.id), {
        ...att,
        finishedAt: serverTimestamp(),
      });
    }
    b3.set(seedRef, {
      seeded: true,
      createdAt: serverTimestamp(),
    });
    await b3.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seed_initial_data');
  }
}

export async function loginTeacher(username: string, password: string): Promise<TeacherUser> {
  if (!auth.currentUser) {
    throw new Error('Avval Google hisobingiz bilan ulaning.');
  }
  await ensureFirestoreSeeded();

  let snap;
  try {
    snap = await getDoc(doc(db, 'settings', 'teacher_auth'));
  } catch {
    throw new Error('Ushbu Google hisobida administrator huquqi yo‘q.');
  }

  if (!snap.exists()) {
    throw new Error('O‘qituvchi hisobi sozlanmagan.');
  }
  const creds = snap.data() as TeacherAuthDoc;
  const ok =
    username.trim() === creds.username &&
    (await verifyPasswordClient(password, creds.passwordSalt, creds.passwordHash));
  if (!ok) {
    throw new Error('O‘qituvchi logini yoki paroli noto‘g‘ri.');
  }

  const teacher: TeacherUser = {
    id: creds.id,
    username: creds.username,
    fullName: creds.fullName,
  };
  saveTeacherSession(teacher);
  return teacher;
}

export async function logoutTeacher(): Promise<void> {
  saveTeacherSession(null);
  try {
    await signOut(auth);
  } catch {
    // Ignore
  }
}

export async function updateTeacherCredentials(params: {
  currentPassword: string;
  newUsername: string;
  newPassword: string;
}): Promise<TeacherUser> {
  if (!auth.currentUser) {
    throw new Error('Avval Google hisobingiz bilan ulaning.');
  }
  const ref = doc(db, 'settings', 'teacher_auth');
  let snap;
  try {
    snap = await getDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'settings/teacher_auth');
  }
  if (!snap.exists()) throw new Error('O‘qituvchi ma’lumotlari topilmadi.');

  const creds = snap.data() as TeacherAuthDoc;
  const validCurrent = await verifyPasswordClient(
    params.currentPassword,
    creds.passwordSalt,
    creds.passwordHash,
  );
  if (!validCurrent) {
    throw new Error('Joriy parol noto‘g‘ri.');
  }

  const cleanUsername = params.newUsername.trim();
  if (cleanUsername.length < 3) {
    throw new Error('Yangi login kamida 3 ta belgidan iborat bo‘lishi kerak.');
  }
  if (!/^[a-zA-Z0-9_.-]+$/.test(cleanUsername)) {
    throw new Error('Loginda faqat lotin harflari, raqamlar va _ . - belgilaridan foydalaning.');
  }

  let nextSalt = creds.passwordSalt;
  let nextHash = creds.passwordHash;
  if (params.newPassword.trim()) {
    if (params.newPassword.trim().length < 4) {
      throw new Error('Yangi parol kamida 4 ta belgidan iborat bo‘lishi kerak.');
    }
    const hashed = await hashPasswordClient(params.newPassword.trim());
    nextSalt = hashed.passwordSalt;
    nextHash = hashed.passwordHash;
  }

  try {
    await updateDoc(ref, {
      username: cleanUsername,
      passwordSalt: nextSalt,
      passwordHash: nextHash,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'settings/teacher_auth');
  }

  const updated: TeacherUser = {
    id: creds.id,
    username: cleanUsername,
    fullName: creds.fullName,
  };
  saveTeacherSession(updated);
  return updated;
}

// Public Reads
export async function fetchOlympiads(): Promise<Olympiad[]> {
  try {
    const q = query(collection(db, 'olympiads'), where('isPublished', '==', true));
    const snap = await getDocs(q);
    const list: Olympiad[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id || d.id,
        title: String(data.title || ''),
        subject: String(data.subject || ''),
        description: String(data.description || ''),
        rules: String(data.rules || ''),
        prizeInfo: String(data.prizeInfo || ''),
        minGrade: Number(data.minGrade || 1),
        maxGrade: Number(data.maxGrade || 11),
        stagesCount: Number(data.stagesCount || 1),
        questionsCount: Number(data.questionsCount || 0),
        priceUzs: Number(data.priceUzs || 0),
        durationMinutes: Number(data.durationMinutes || 30),
        status: (data.status as OlympiadStatus) || 'active',
        startAt: String(data.startAt || ''),
        endAt: String(data.endAt || ''),
        isPublished: Boolean(data.isPublished),
        participantsCount: Number(data.participantsCount || 0),
        actualQuestionsCount: Number(data.actualQuestionsCount || 0),
        createdAt: tsToIso(data.createdAt),
      };
    });
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'olympiads');
  }
}

export async function fetchSanitizedQuestions(olympiadId: string): Promise<Omit<Question, 'correctOption'>[]> {
  const path = `olympiads/${olympiadId}/questions`;
  try {
    const q = query(collection(db, 'olympiads', olympiadId, 'questions'), where('olympiadPublished', '==', true));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: data.id || d.id,
          olympiadId: String(data.olympiadId || olympiadId),
          stageNumber: Number(data.stageNumber || 1),
          order: Number(data.order || 1),
          text: String(data.text || ''),
          optionA: String(data.optionA || ''),
          optionB: String(data.optionB || ''),
          optionC: String(data.optionC || ''),
          optionD: String(data.optionD || ''),
          points: Number(data.points || 1),
        };
      })
      .sort((a, b) => a.stageNumber - b.stageNumber || a.order - b.order);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchLeaderboard(olympiadId: string): Promise<LeaderboardRow[]> {
  try {
    const q = query(
      collection(db, 'attempts'),
      where('olympiadId', '==', olympiadId),
      where('isSubmitted', '==', true),
    );
    const snap = await getDocs(q);
    const sorted = snap.docs
      .map((d) => d.data())
      .sort(
        (a, b) =>
          Number(b.score || 0) - Number(a.score || 0) ||
          Number(a.durationSeconds || 0) - Number(b.durationSeconds || 0),
      );
    return sorted.map((att, idx) => ({
      rank: idx + 1,
      studentName: String(att.studentName || 'O‘quvchi'),
      grade: Number(att.studentGrade || 0),
      score: Number(att.score || 0),
      maxScore: Number(att.maxScore || 0),
      durationSeconds: Number(att.durationSeconds || 0),
      finishedAt: tsToIso(att.finishedAt),
      studentId: String(att.studentId || ''),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'attempts');
  }
}

// Student 2-Check Entry + Payment + Submit
export async function enterOlympiad(
  olympiad: Olympiad,
  firstName: string,
  lastName: string,
  grade: number,
): Promise<{
  student: Student;
  registration: Registration;
  attempt: Attempt | null;
  questions: Omit<Question, 'correctOption'>[];
}> {
  const lookupId = await computeStudentLookupId(firstName, lastName, grade);
  const lookupPath = `studentLookup/${lookupId}`;
  let lookupSnap;
  try {
    lookupSnap = await getDoc(doc(db, 'studentLookup', lookupId));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, lookupPath);
  }

  // CHECK 1: Student roster match (case-insensitive via normalized hash)
  if (!lookupSnap.exists()) {
    throw new Error('Sizning ism, familiya va sinfingiz o‘qituvchi bazasida topilmadi.');
  }

  const lData = lookupSnap.data();
  const student: Student = {
    id: String(lData.studentId),
    firstName: String(lData.firstName),
    lastName: String(lData.lastName),
    grade: Number(lData.grade),
    lookupId,
    createdAt: tsToIso(lData.createdAt),
  };

  // CHECK 2: Grade range check
  if (student.grade < olympiad.minGrade || student.grade > olympiad.maxGrade) {
    throw new Error(
      `Ushbu musobaqa faqat ${olympiad.minGrade}–${olympiad.maxGrade}-sinflar uchun. Sizning sinfingiz (${student.grade}-sinf) mos kelmaydi.`,
    );
  }

  if (olympiad.status === 'upcoming') {
    throw new Error('Musobaqa hali boshlanmagan.');
  }

  const regId = `reg_${olympiad.id}_${student.id}`;
  const regRef = doc(db, 'registrations', regId);
  let regSnap;
  try {
    regSnap = await getDoc(regRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `registrations/${regId}`);
  }

  let registration: Registration;
  if (!regSnap.exists()) {
    if (olympiad.status === 'finished') {
      throw new Error('Ushbu musobaqa yakunlangan va ro‘yxatdan o‘tish yopilgan.');
    }
    const paymentStatus: PaymentStatus = olympiad.priceUzs === 0 ? 'free' : 'pending';
    const olyRef = doc(db, 'olympiads', olympiad.id);
    const olySnap = await getDoc(olyRef);
    const currentParticipants = olySnap.exists() ? Number(olySnap.data().participantsCount || 0) : 0;

    try {
      const batch = writeBatch(db);
      batch.set(regRef, {
        id: regId,
        olympiadId: olympiad.id,
        studentId: student.id,
        studentName: `${student.firstName} ${student.lastName}`,
        studentGrade: student.grade,
        paymentStatus,
        receiptCode: '',
        registeredAt: serverTimestamp(),
      });
      batch.update(olyRef, {
        participantsCount: currentParticipants + 1,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `registrations/${regId}`);
    }

    registration = {
      id: regId,
      olympiadId: olympiad.id,
      studentId: student.id,
      paymentStatus,
      receiptCode: '',
      registeredAt: new Date().toISOString(),
    };
  } else {
    const rData = regSnap.data();
    registration = {
      id: rData.id || regSnap.id,
      olympiadId: String(rData.olympiadId),
      studentId: String(rData.studentId),
      paymentStatus: (rData.paymentStatus as PaymentStatus) || 'free',
      receiptCode: String(rData.receiptCode || ''),
      registeredAt: tsToIso(rData.registeredAt),
    };
  }

  const attId = `att_${olympiad.id}_${student.id}`;
  let attSnap;
  try {
    attSnap = await getDoc(doc(db, 'attempts', attId));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `attempts/${attId}`);
  }

  let attempt: Attempt | null = null;
  if (attSnap.exists()) {
    const aData = attSnap.data();
    attempt = {
      id: aData.id || attSnap.id,
      registrationId: String(aData.registrationId),
      olympiadId: String(aData.olympiadId),
      studentId: String(aData.studentId),
      startedAt: String(aData.startedAt || ''),
      finishedAt: tsToIso(aData.finishedAt),
      score: Number(aData.score || 0),
      maxScore: Number(aData.maxScore || 0),
      durationSeconds: Number(aData.durationSeconds || 1),
      isSubmitted: Boolean(aData.isSubmitted),
      answers: (aData.answers as Record<string, CorrectOption>) || {},
    };
  }

  const questions = await fetchSanitizedQuestions(olympiad.id);
  return { student, registration, attempt, questions };
}

export async function payRegistration(
  registrationId: string,
  olympiadId: string,
  method: string,
  receiptCode: string,
): Promise<{
  registration: Registration;
  questions: Omit<Question, 'correctOption'>[];
}> {
  const cleanCode = receiptCode.trim() || `${method.toUpperCase()}-${Date.now().toString().slice(-6)}`;
  const regRef = doc(db, 'registrations', registrationId);
  try {
    await updateDoc(regRef, {
      paymentStatus: 'paid',
      receiptCode: cleanCode,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `registrations/${registrationId}`);
  }

  const snap = await getDoc(regRef);
  const rData = snap.data() || {};
  const registration: Registration = {
    id: registrationId,
    olympiadId,
    studentId: String(rData.studentId || ''),
    paymentStatus: 'paid',
    receiptCode: cleanCode,
    registeredAt: tsToIso(rData.registeredAt),
  };
  const questions = await fetchSanitizedQuestions(olympiadId);
  return { registration, questions };
}

export async function submitAttempt(
  olympiad: Olympiad,
  student: Student,
  answers: Record<string, CorrectOption>,
  durationSeconds: number,
  startedAtIso: string,
): Promise<Attempt> {
  const regId = `reg_${olympiad.id}_${student.id}`;
  const attId = `att_${olympiad.id}_${student.id}`;

  const q = query(collection(db, 'olympiads', olympiad.id, 'questions'), where('olympiadPublished', '==', true));
  const qSnap = await getDocs(q);
  let score = 0;
  let maxScore = 0;
  const cleanAnswers: Record<string, CorrectOption> = {};

  for (const d of qSnap.docs) {
    const qData = d.data();
    const pts = Number(qData.points || 1);
    maxScore += pts;
    const chosen = answers[d.id];
    if (chosen && ['A', 'B', 'C', 'D'].includes(chosen)) {
      cleanAnswers[d.id] = chosen;
      if (chosen === qData.correctOption) {
        score += pts;
      }
    }
  }

  const safeDur = Math.max(1, Math.min(86400, Math.round(durationSeconds || 1)));
  try {
    await setDoc(doc(db, 'attempts', attId), {
      id: attId,
      registrationId: regId,
      olympiadId: olympiad.id,
      contestTitle: olympiad.title,
      studentId: student.id,
      studentName: `${student.firstName} ${student.lastName}`,
      studentGrade: student.grade,
      startedAt: startedAtIso,
      finishedAt: serverTimestamp(),
      score,
      maxScore,
      durationSeconds: safeDur,
      isSubmitted: true,
      answers: cleanAnswers,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `attempts/${attId}`);
  }

  return {
    id: attId,
    registrationId: regId,
    olympiadId: olympiad.id,
    studentId: student.id,
    startedAt: startedAtIso,
    finishedAt: new Date().toISOString(),
    score,
    maxScore,
    durationSeconds: safeDur,
    isSubmitted: true,
    answers: cleanAnswers,
  };
}

// Teacher CRUD Operations
export async function fetchStudents(): Promise<Student[]> {
  try {
    const snap = await getDocs(collection(db, 'students'));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: data.id || d.id,
          firstName: String(data.firstName || ''),
          lastName: String(data.lastName || ''),
          grade: Number(data.grade || 1),
          lookupId: String(data.lookupId || ''),
          createdAt: tsToIso(data.createdAt),
        };
      })
      .sort((a, b) => a.grade - b.grade || a.lastName.localeCompare(b.lastName));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'students');
  }
}

export async function addStudent(firstName: string, lastName: string, grade: number): Promise<Student> {
  const fn = firstName.trim();
  const ln = lastName.trim();
  const gr = Math.max(1, Math.min(11, Math.round(grade)));
  if (!fn || !ln) {
    throw new Error('O‘quvchining ismi va familiyasini kiriting.');
  }
  const lookupId = await computeStudentLookupId(fn, ln, gr);
  const lookupRef = doc(db, 'studentLookup', lookupId);
  const existing = await getDoc(lookupRef);
  if (existing.exists()) {
    throw new Error('Ushbu ism, familiya va sinfdagi o‘quvchi bazada mavjud.');
  }

  const id = safeId('st');
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'students', id), {
      id,
      firstName: fn,
      lastName: ln,
      grade: gr,
      lookupId,
      createdAt: serverTimestamp(),
    });
    batch.set(lookupRef, {
      studentId: id,
      firstName: fn,
      lastName: ln,
      grade: gr,
      active: true,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `students/${id}`);
  }

  return {
    id,
    firstName: fn,
    lastName: ln,
    grade: gr,
    lookupId,
    createdAt: new Date().toISOString(),
  };
}

export async function deleteStudent(student: Student): Promise<void> {
  const lookupId =
    student.lookupId || (await computeStudentLookupId(student.firstName, student.lastName, student.grade));
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'students', student.id));
    batch.delete(doc(db, 'studentLookup', lookupId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `students/${student.id}`);
  }
}

export async function createOlympiad(payload: {
  title: string;
  subject: string;
  description: string;
  minGrade: number;
  maxGrade: number;
  stagesCount: number;
  questionsCount: number;
  priceUzs: number;
  durationMinutes: number;
  status: OlympiadStatus;
  rules: string;
  prizeInfo: string;
}): Promise<void> {
  const minG = Math.max(1, Math.min(11, Number(payload.minGrade)));
  const maxG = Math.max(minG, Math.min(11, Number(payload.maxGrade)));
  const id = safeId('oly');
  const now = Date.now();
  try {
    await setDoc(doc(db, 'olympiads', id), {
      id,
      title: payload.title.trim(),
      subject: payload.subject.trim(),
      description: payload.description.trim(),
      rules: payload.rules.trim(),
      prizeInfo: payload.prizeInfo.trim(),
      minGrade: minG,
      maxGrade: maxG,
      stagesCount: Math.max(1, Math.min(10, Number(payload.stagesCount) || 1)),
      questionsCount: Math.max(0, Math.min(200, Number(payload.questionsCount) || 0)),
      priceUzs: Math.max(0, Math.min(10000000, Number(payload.priceUzs) || 0)),
      durationMinutes: Math.max(1, Math.min(360, Number(payload.durationMinutes) || 30)),
      status: payload.status,
      startAt: new Date(now).toISOString(),
      endAt: new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString(),
      isPublished: true,
      participantsCount: 0,
      actualQuestionsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `olympiads/${id}`);
  }
}

export async function updateOlympiad(
  id: string,
  payload: {
    title: string;
    subject: string;
    description: string;
    minGrade: number;
    maxGrade: number;
    stagesCount: number;
    questionsCount: number;
    priceUzs: number;
    durationMinutes: number;
    status: OlympiadStatus;
    rules: string;
    prizeInfo: string;
  },
): Promise<void> {
  const minG = Math.max(1, Math.min(11, Number(payload.minGrade)));
  const maxG = Math.max(minG, Math.min(11, Number(payload.maxGrade)));
  try {
    await updateDoc(doc(db, 'olympiads', id), {
      title: payload.title.trim(),
      subject: payload.subject.trim(),
      description: payload.description.trim(),
      rules: payload.rules.trim(),
      prizeInfo: payload.prizeInfo.trim(),
      minGrade: minG,
      maxGrade: maxG,
      stagesCount: Math.max(1, Math.min(10, Number(payload.stagesCount) || 1)),
      questionsCount: Math.max(0, Math.min(200, Number(payload.questionsCount) || 0)),
      priceUzs: Math.max(0, Math.min(10000000, Number(payload.priceUzs) || 0)),
      durationMinutes: Math.max(1, Math.min(360, Number(payload.durationMinutes) || 30)),
      status: payload.status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `olympiads/${id}`);
  }
}

export async function deleteOlympiad(id: string): Promise<void> {
  try {
    const [qSnap, rSnap, aSnap] = await Promise.all([
      getDocs(collection(db, 'olympiads', id, 'questions')),
      getDocs(query(collection(db, 'registrations'), where('olympiadId', '==', id))),
      getDocs(query(collection(db, 'attempts'), where('olympiadId', '==', id))),
    ]);
    const batch = writeBatch(db);
    qSnap.docs.forEach((d) => batch.delete(d.ref));
    rSnap.docs.forEach((d) => batch.delete(d.ref));
    aSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'olympiads', id));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `olympiads/${id}`);
  }
}

export async function fetchTeacherQuestions(olympiadId: string): Promise<Question[]> {
  try {
    const snap = await getDocs(collection(db, 'olympiads', olympiadId, 'questions'));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: data.id || d.id,
          olympiadId: String(data.olympiadId || olympiadId),
          stageNumber: Number(data.stageNumber || 1),
          order: Number(data.order || 1),
          text: String(data.text || ''),
          optionA: String(data.optionA || ''),
          optionB: String(data.optionB || ''),
          optionC: String(data.optionC || ''),
          optionD: String(data.optionD || ''),
          correctOption: (data.correctOption as CorrectOption) || 'A',
          points: Number(data.points || 5),
        };
      })
      .sort((a, b) => a.stageNumber - b.stageNumber || a.order - b.order);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `olympiads/${olympiadId}/questions`);
  }
}

export async function addQuestion(
  olympiadId: string,
  qData: {
    stageNumber: number;
    order: number;
    text: string;
    optionA: string;
    optionB: string;
    optionC: string;
    optionD: string;
    correctOption: CorrectOption;
    points: number;
  },
): Promise<void> {
  const qId = safeId('q');
  const qCol = collection(db, 'olympiads', olympiadId, 'questions');
  const existingQ = await getDocs(qCol);
  const nextCount = existingQ.size + 1;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'olympiads', olympiadId, 'questions', qId), {
      id: qId,
      olympiadId,
      olympiadPublished: true,
      stageNumber: Math.max(1, Math.min(10, Number(qData.stageNumber) || 1)),
      order: Math.max(1, Math.min(500, Number(qData.order) || 1)),
      text: qData.text.trim(),
      optionA: qData.optionA.trim(),
      optionB: qData.optionB.trim(),
      optionC: qData.optionC.trim(),
      optionD: qData.optionD.trim(),
      correctOption: qData.correctOption,
      points: Math.max(1, Math.min(100, Number(qData.points) || 5)),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'olympiads', olympiadId), {
      actualQuestionsCount: nextCount,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `olympiads/${olympiadId}/questions/${qId}`);
  }
}

export async function deleteQuestion(olympiadId: string, questionId: string): Promise<void> {
  const qCol = collection(db, 'olympiads', olympiadId, 'questions');
  const existingQ = await getDocs(qCol);
  const nextCount = Math.max(0, existingQ.size - 1);

  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'olympiads', olympiadId, 'questions', questionId));
    batch.update(doc(db, 'olympiads', olympiadId), {
      actualQuestionsCount: nextCount,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `olympiads/${olympiadId}/questions/${questionId}`);
  }
}

export async function fetchParticipants(olympiadId: string): Promise<ParticipantRow[]> {
  try {
    const [regSnap, attSnap] = await Promise.all([
      getDocs(query(collection(db, 'registrations'), where('olympiadId', '==', olympiadId))),
      getDocs(query(collection(db, 'attempts'), where('olympiadId', '==', olympiadId))),
    ]);

    const attByStudent = new Map<string, Attempt>();
    attSnap.docs.forEach((d) => {
      const a = d.data();
      attByStudent.set(String(a.studentId), {
        id: a.id || d.id,
        registrationId: String(a.registrationId),
        olympiadId: String(a.olympiadId),
        studentId: String(a.studentId),
        startedAt: String(a.startedAt || ''),
        finishedAt: tsToIso(a.finishedAt),
        score: Number(a.score || 0),
        maxScore: Number(a.maxScore || 0),
        durationSeconds: Number(a.durationSeconds || 1),
        isSubmitted: Boolean(a.isSubmitted),
        answers: (a.answers as Record<string, CorrectOption>) || {},
      });
    });

    return regSnap.docs
      .map((d) => {
        const r = d.data();
        const fullName = String(r.studentName || 'O‘quvchi').trim();
        const parts = fullName.split(/\s+/);
        const firstName = parts[0] || fullName;
        const lastName = parts.slice(1).join(' ') || '';
        const student: Student = {
          id: String(r.studentId),
          firstName,
          lastName,
          grade: Number(r.studentGrade || 0),
          createdAt: tsToIso(r.registeredAt),
        };
        const registration: Registration = {
          id: r.id || d.id,
          olympiadId: String(r.olympiadId),
          studentId: String(r.studentId),
          paymentStatus: (r.paymentStatus as PaymentStatus) || 'free',
          receiptCode: String(r.receiptCode || ''),
          registeredAt: tsToIso(r.registeredAt),
        };
        return {
          registration,
          student,
          attempt: attByStudent.get(student.id) || null,
        };
      })
      .sort(
        (a, b) =>
          new Date(b.registration.registeredAt).getTime() -
          new Date(a.registration.registeredAt).getTime(),
      );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'registrations');
  }
}

export async function updateRegistrationPaymentStatus(
  registrationId: string,
  paymentStatus: PaymentStatus,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'registrations', registrationId), {
      paymentStatus,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `registrations/${registrationId}`);
  }
}

export async function fetchRecentResults(): Promise<RecentResultRow[]> {
  try {
    const snap = await getDocs(query(collection(db, 'attempts'), where('isSubmitted', '==', true)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: data.id || d.id,
          studentName: String(data.studentName || 'O‘quvchi'),
          grade: Number(data.studentGrade || 0),
          contestTitle: String(data.contestTitle || 'Musobaqa'),
          score: Number(data.score || 0),
          maxScore: Number(data.maxScore || 0),
          durationSeconds: Number(data.durationSeconds || 0),
          finishedTs: new Date(tsToIso(data.finishedAt)).getTime(),
        };
      })
      .sort((a, b) => b.finishedTs - a.finishedTs)
      .slice(0, 30)
      .map(({ finishedTs: _ft, ...row }) => row);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'attempts');
  }
}

export async function deleteAttemptResult(attemptId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'attempts', attemptId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `attempts/${attemptId}`);
  }
}
