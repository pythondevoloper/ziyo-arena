import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, Edit3, HelpCircle, Users, X, ArrowLeft, KeyRound } from 'lucide-react';
import type {
  CorrectOption,
  Olympiad,
  OlympiadStatus,
  ParticipantRow,
  PaymentStatus,
  Question,
  RecentResultRow,
  Student,
  TeacherUser,
} from '../types';
import {
  formatDuration,
  formatGradeRange,
  formatUzs,
  getPaymentLabel,
  getStatusLabel,
} from '../utils/format';

interface TeacherDashboardProps {
  teacher: TeacherUser | null;
  teacherToken: string;
  olympiads: Olympiad[];
  onRefresh: () => Promise<void>;
  onLoginSuccess: (token: string, teacher: TeacherUser) => void;
  onTeacherUpdated: (teacher: TeacherUser) => void;
}

const SUBJECT_OPTIONS = [
  'Matematika',
  'Informatika',
  'Ingliz tili',
  'Mantiqiy savollar',
  'Fizika',
  'Kimyo',
  'Ona tili va adabiyot',
];

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({
  teacher,
  teacherToken,
  olympiads,
  onRefresh,
  onLoginSuccess,
  onTeacherUpdated,
}) => {
  // Inline login state if unauthenticated
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);

  // Credentials modal state
  const [credsOpen, setCredsOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [credsError, setCredsError] = useState('');
  const [credsSuccess, setCredsSuccess] = useState('');
  const [credsSaving, setCredsSaving] = useState(false);

  const [subView, setSubView] = useState<'list' | 'questions' | 'participants'>('list');
  const [activeOlympiad, setActiveOlympiad] = useState<Olympiad | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Student Roster state (ONLY firstName, lastName, grade)
  const [students, setStudents] = useState<Student[]>([]);
  const [stFirst, setStFirst] = useState('');
  const [stLast, setStLast] = useState('');
  const [stGrade, setStGrade] = useState(8);
  const [stMsg, setStMsg] = useState('');

  // Recent Results
  const [recentResults, setRecentResults] = useState<RecentResultRow[]>([]);

  // Contest Form
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('Matematika');
  const [description, setDescription] = useState('');
  const [minGrade, setMinGrade] = useState(5);
  const [maxGrade, setMaxGrade] = useState(9);
  const [stagesCount, setStagesCount] = useState(1);
  const [questionsCount, setQuestionsCount] = useState(10);
  const [priceUzs, setPriceUzs] = useState(0);
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [status, setStatus] = useState<OlympiadStatus>('active');
  const [rules, setRules] = useState('');
  const [prizeInfo, setPrizeInfo] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Questions state
  const [questions, setQuestions] = useState<Question[]>([]);
  const [qStage, setQStage] = useState(1);
  const [qOrder, setQOrder] = useState(1);
  const [qText, setQText] = useState('');
  const [qA, setQA] = useState('');
  const [qB, setQB] = useState('');
  const [qC, setQC] = useState('');
  const [qD, setQD] = useState('');
  const [qCorrect, setQCorrect] = useState<CorrectOption>('A');
  const [qPoints, setQPoints] = useState(5);

  // Participants state
  const [participants, setParticipants] = useState<ParticipantRow[]>([]);

  const loadTeacherData = useCallback(async () => {
    if (!teacherToken) return;
    const headers = { 'x-teacher-token': teacherToken };
    const [stRes, resRes] = await Promise.all([
      fetch('/api/students', { headers }),
      fetch('/api/teacher/recent-results', { headers }),
    ]);
    if (stRes.ok) setStudents(await stRes.json());
    if (resRes.ok) setRecentResults(await resRes.json());
  }, [teacherToken]);

  useEffect(() => {
    void loadTeacherData();
    setSubView('list');
  }, [loadTeacherData]);

  const handleInlineLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginBusy(true);
    try {
      const res = await fetch('/api/teacher/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: loginUser, password: loginPass }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login yoki parol noto‘g‘ri.');
      onLoginSuccess(data.token, data.teacher);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Xatolik');
    } finally {
      setLoginBusy(false);
    }
  };

  if (!teacher || !teacherToken) {
    return (
      <section className="max-w-md mx-auto px-6 py-14">
        <div className="bg-white border border-slate-200 rounded-xl p-8">
          <h1 className="font-display text-2xl font-bold text-slate-900 mb-2">O‘qituvchi kirishi</h1>
          <p className="text-xs text-slate-600 mb-6">
            Autentifikatsiyadan o‘tmagan foydalanuvchilar boshqaruv paneliga kira olmaydi. Namuna: <span className="font-mono text-slate-900">ustoz</span> / <span className="font-mono text-slate-900">ustoz123</span>
          </p>
          {loginError && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {loginError}
            </div>
          )}
          <form onSubmit={handleInlineLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Foydalanuvchi nomi</label>
              <input
                type="text"
                required
                value={loginUser}
                onChange={(e) => setLoginUser(e.target.value)}
                placeholder="ustoz"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Parol</label>
              <input
                type="password"
                required
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loginBusy}
              className="w-full py-2.5 bg-[#1D4ED8] text-white text-sm font-semibold rounded-lg hover:bg-[#1E40AF] cursor-pointer"
            >
              {loginBusy ? 'Tekshirilmoqda...' : 'Kirish'}
            </button>
          </form>
        </div>
      </section>
    );
  }

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setStMsg('');
    const res = await fetch('/api/students', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-teacher-token': teacherToken,
      },
      body: JSON.stringify({ firstName: stFirst, lastName: stLast, grade: stGrade }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStMsg(data.error || 'Xatolik');
      return;
    }
    setStFirst('');
    setStLast('');
    setStMsg(`${data.firstName} ${data.lastName} (${data.grade}-sinf) bazaga qo‘shildi.`);
    await loadTeacherData();
  };

  const handleDeleteStudent = async (id: string) => {
    await fetch(`/api/students/${id}`, {
      method: 'DELETE',
      headers: { 'x-teacher-token': teacherToken },
    });
    await loadTeacherData();
  };

  const handleDeleteResult = async (id: string) => {
    const res = await fetch(`/api/attempts/${id}`, {
      method: 'DELETE',
      headers: { 'x-teacher-token': teacherToken },
    });
    if (res.ok) {
      await loadTeacherData();
      await onRefresh();
    }
  };

  const openCreateForm = () => {
    setEditingId(null);
    setTitle('');
    setSubject('Matematika');
    setDescription('');
    setMinGrade(5);
    setMaxGrade(9);
    setStagesCount(1);
    setQuestionsCount(10);
    setPriceUzs(0);
    setDurationMinutes(45);
    setStatus('active');
    setRules('Har bir ishtirokchi testni faqat bir marta topshiradi.');
    setPrizeInfo('G‘oliblarga elektron sertifikat va diplom.');
    setFormError('');
    setFormOpen(true);
  };

  const openEditForm = (o: Olympiad) => {
    setEditingId(o.id);
    setTitle(o.title);
    setSubject(o.subject);
    setDescription(o.description);
    setMinGrade(o.minGrade);
    setMaxGrade(o.maxGrade);
    setStagesCount(o.stagesCount);
    setQuestionsCount(o.questionsCount);
    setPriceUzs(o.priceUzs);
    setDurationMinutes(o.durationMinutes);
    setStatus(o.status);
    setRules(o.rules);
    setPrizeInfo(o.prizeInfo);
    setFormError('');
    setFormOpen(true);
  };

  const handleSaveOlympiad = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const url = editingId ? `/api/olympiads/${editingId}` : '/api/olympiads';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'x-teacher-token': teacherToken,
        },
        body: JSON.stringify({
          title,
          subject,
          description,
          minGrade,
          maxGrade,
          stagesCount,
          questionsCount,
          priceUzs,
          durationMinutes,
          status,
          rules,
          prizeInfo,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Saqlashda xatolik');
      setFormOpen(false);
      await onRefresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Xatolik yuz berdi');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteOlympiad = async (id: string) => {
    await fetch(`/api/olympiads/${id}`, {
      method: 'DELETE',
      headers: { 'x-teacher-token': teacherToken },
    });
    await onRefresh();
  };

  const loadQuestions = async (olympiad: Olympiad) => {
    setActiveOlympiad(olympiad);
    setSubView('questions');
    const res = await fetch(`/api/olympiads/${olympiad.id}/questions`, {
      headers: { 'x-teacher-token': teacherToken },
    });
    const list: Question[] = await res.json();
    setQuestions(list);
    setQOrder(list.length + 1);
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOlympiad) return;
    const res = await fetch(`/api/olympiads/${activeOlympiad.id}/questions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-teacher-token': teacherToken,
      },
      body: JSON.stringify({
        stageNumber: qStage,
        order: qOrder,
        text: qText,
        optionA: qA,
        optionB: qB,
        optionC: qC,
        optionD: qD,
        correctOption: qCorrect,
        points: qPoints,
      }),
    });
    if (res.ok) {
      setQText('');
      setQA('');
      setQB('');
      setQC('');
      setQD('');
      await loadQuestions(activeOlympiad);
      await onRefresh();
    }
  };

  const handleDeleteQuestion = async (qId: string) => {
    if (!activeOlympiad) return;
    await fetch(`/api/questions/${qId}`, {
      method: 'DELETE',
      headers: { 'x-teacher-token': teacherToken },
    });
    await loadQuestions(activeOlympiad);
    await onRefresh();
  };

  const loadParticipants = async (olympiad: Olympiad) => {
    setActiveOlympiad(olympiad);
    setSubView('participants');
    const res = await fetch(`/api/olympiads/${olympiad.id}/participants`, {
      headers: { 'x-teacher-token': teacherToken },
    });
    const data: ParticipantRow[] = await res.json();
    setParticipants(data);
  };

  const handleUpdatePayment = async (regId: string, paymentStatus: PaymentStatus) => {
    if (!activeOlympiad) return;
    await fetch(`/api/registrations/${regId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-teacher-token': teacherToken,
      },
      body: JSON.stringify({ paymentStatus }),
    });
    await loadParticipants(activeOlympiad);
  };

  return (
    <section className="max-w-7xl mx-auto px-6 py-10">
      {subView === 'list' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                O‘qituvchi boshqaruv paneli
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Musobaqalar yaratish, bazaga o‘quvchi qo‘shish va natijalarni boshqarish.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setNewUsername(teacher.username);
                  setCurrentPassword('');
                  setNewPassword('');
                  setConfirmPassword('');
                  setCredsError('');
                  setCredsSuccess('');
                  setCredsOpen(true);
                }}
                className="px-4 py-2.5 border border-slate-300 bg-white text-slate-700 text-sm font-semibold rounded-lg hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                Login va parol
              </button>
              <button
                type="button"
                onClick={openCreateForm}
                className="px-4 py-2.5 bg-[#1D4ED8] text-white text-sm font-semibold rounded-lg hover:bg-[#1E40AF] flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                + Musobaqa
              </button>
            </div>
          </div>

          {/* Musobaqalar jadvali */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto mb-8">
            <div className="px-5 py-4 border-b border-slate-200 font-display font-bold text-slate-900">
              Musobaqalar ro‘yxati
            </div>
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Musobaqa va fani</th>
                  <th className="px-5 py-3.5 font-semibold">Sinf oralig‘i</th>
                  <th className="px-5 py-3.5 font-semibold">Bosqich / Savol</th>
                  <th className="px-5 py-3.5 font-semibold">Narxi</th>
                  <th className="px-5 py-3.5 font-semibold">Davomiylik</th>
                  <th className="px-5 py-3.5 font-semibold">Holati</th>
                  <th className="px-5 py-3.5 font-semibold text-right">Boshqaruv</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {olympiads.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900">{o.title}</div>
                      <div className="text-xs text-slate-500">{o.subject}</div>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700 whitespace-nowrap">
                      {formatGradeRange(o.minGrade, o.maxGrade)}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-700 tabular-nums">
                      {o.stagesCount} bosqich · {o.actualQuestionsCount ?? 0} savol
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs font-medium text-slate-900 tabular-nums whitespace-nowrap">
                      {formatUzs(o.priceUzs)}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-700 tabular-nums">
                      {o.durationMinutes} daq
                    </td>
                    <td className="px-5 py-3.5 text-xs font-semibold whitespace-nowrap">
                      {getStatusLabel(o.status)}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => loadQuestions(o)}
                          className="px-2.5 py-1.5 text-xs font-medium text-[#1D4ED8] hover:bg-blue-50 rounded-md inline-flex items-center gap-1 cursor-pointer"
                        >
                          <HelpCircle className="w-3.5 h-3.5" />
                          Savollar
                        </button>
                        <button
                          type="button"
                          onClick={() => loadParticipants(o)}
                          className="px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-md inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Users className="w-3.5 h-3.5" />
                          Qatnashchilar
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditForm(o)}
                          aria-label="Tahrirlash"
                          className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteOlympiad(o.id)}
                          aria-label="O‘chirish"
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* O'quvchi qo'shish (FAQAT ism, familiya, sinf) va bazadagi o'quvchilar */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
            <div className="bg-white border border-slate-200 rounded-xl p-6 h-fit">
              <h2 className="font-display text-lg font-bold text-slate-900 mb-1">O‘quvchi qo‘shish</h2>
              <p className="text-xs text-slate-500 mb-4">
                Faqat bazaga kiritilgan o‘quvchilar testga kira oladi.
              </p>

              {stMsg && (
                <div className="mb-3 p-2.5 rounded-lg bg-slate-100 text-xs text-slate-800">{stMsg}</div>
              )}

              <form onSubmit={handleAddStudent} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Ism</label>
                  <input
                    type="text"
                    required
                    value={stFirst}
                    onChange={(e) => setStFirst(e.target.value)}
                    placeholder="Masalan: Sardor"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Familiya</label>
                  <input
                    type="text"
                    required
                    value={stLast}
                    onChange={(e) => setStLast(e.target.value)}
                    placeholder="Masalan: Rahimov"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Sinf</label>
                  <select
                    value={stGrade}
                    onChange={(e) => setStGrade(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm"
                  >
                    {Array.from({ length: 11 }, (_, i) => i + 1).map((g) => (
                      <option key={g} value={g}>
                        {g}-sinf
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#1D4ED8] text-white text-sm font-semibold rounded-lg hover:bg-[#1E40AF] cursor-pointer"
                >
                  Bazaga qo‘shish
                </button>
              </form>
            </div>

            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Bazada ro‘yxatga olingan o‘quvchilar
                </h2>
                <span className="font-mono text-xs text-slate-500 tabular-nums">{students.length} nafar</span>
              </div>
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Ism</th>
                    <th className="px-5 py-3">Familiya</th>
                    <th className="px-5 py-3">Sinf</th>
                    <th className="px-5 py-3 text-right">Amal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-medium text-slate-900">{st.firstName}</td>
                      <td className="px-5 py-3 font-medium text-slate-900">{st.lastName}</td>
                      <td className="px-5 py-3 text-slate-700 tabular-nums">{st.grade}-sinf</td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteStudent(st.id)}
                          className="text-xs text-red-600 hover:underline cursor-pointer"
                        >
                          O‘chirish
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Natijalar jadvali */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <div className="px-5 py-4 border-b border-slate-200 font-display font-bold text-slate-900">
              So‘nggi test natijalari
            </div>
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="px-5 py-3">O‘quvchi</th>
                  <th className="px-5 py-3">Sinf</th>
                  <th className="px-5 py-3">Musobaqa</th>
                  <th className="px-5 py-3 text-right">Ball</th>
                  <th className="px-5 py-3 text-right">Vaqt</th>
                  <th className="px-5 py-3 text-right">Amal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentResults.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                      Hali topshirilgan natijalar yo‘q.
                    </td>
                  </tr>
                ) : (
                  recentResults.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-medium text-slate-900">{r.studentName}</td>
                      <td className="px-5 py-3 text-slate-600 tabular-nums">{r.grade}-sinf</td>
                      <td className="px-5 py-3 text-slate-700">{r.contestTitle}</td>
                      <td className="px-5 py-3 text-right font-mono font-semibold text-[#1D4ED8] tabular-nums">
                        {r.score} / {r.maxScore}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-slate-600 tabular-nums">
                        {formatDuration(r.durationSeconds)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteResult(r.id)}
                          className="text-xs text-red-600 hover:underline cursor-pointer"
                        >
                          O‘chirish
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {subView === 'questions' && activeOlympiad && (
        <div>
          <button
            type="button"
            onClick={() => setSubView('list')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 mb-4 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Boshqaruv paneliga qaytish
          </button>
          <h2 className="font-display text-2xl font-bold text-slate-900 mb-6">
            {activeOlympiad.title} — Savollar banki
          </h2>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <form onSubmit={handleAddQuestion} className="bg-white border border-slate-200 rounded-xl p-6 space-y-3.5 h-fit">
              <h3 className="font-display text-base font-bold text-slate-900">Yangi savol qo‘shish</h3>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Bosqich</label>
                  <input
                    type="number"
                    min={1}
                    max={activeOlympiad.stagesCount}
                    value={qStage}
                    onChange={(e) => setQStage(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Tartib #</label>
                  <input
                    type="number"
                    min={1}
                    value={qOrder}
                    onChange={(e) => setQOrder(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Ball</label>
                  <input
                    type="number"
                    min={1}
                    value={qPoints}
                    onChange={(e) => setQPoints(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Savol matni</label>
                <textarea
                  required
                  rows={3}
                  value={qText}
                  onChange={(e) => setQText(e.target.value)}
                  placeholder="Savolni kiriting..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              {(['A', 'B', 'C', 'D'] as const).map((opt) => {
                const val = opt === 'A' ? qA : opt === 'B' ? qB : opt === 'C' ? qC : qD;
                const setter = opt === 'A' ? setQA : opt === 'B' ? setQB : opt === 'C' ? setQC : setQD;
                return (
                  <div key={opt}>
                    <label className="block text-xs font-medium text-slate-600 mb-1">{opt} variant</label>
                    <input
                      type="text"
                      required
                      value={val}
                      onChange={(e) => setter(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                );
              })}

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">To‘g‘ri javob</label>
                <select
                  value={qCorrect}
                  onChange={(e) => setQCorrect(e.target.value as CorrectOption)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="A">A variant</option>
                  <option value="B">B variant</option>
                  <option value="C">C variant</option>
                  <option value="D">D variant</option>
                </select>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-[#1D4ED8] text-white text-sm font-semibold rounded-lg hover:bg-[#1E40AF] cursor-pointer"
              >
                Savolni qo‘shish
              </button>
            </form>

            <div className="lg:col-span-2 space-y-3">
              {questions.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                  Hozircha savollar qo‘shilmagan.
                </div>
              ) : (
                questions.map((q) => (
                  <div key={q.id} className="bg-white border border-slate-200 rounded-xl p-5">
                    <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                      <span>
                        {q.stageNumber}-bosqich · #{q.order} · {q.points} ball
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteQuestion(q.id)}
                        className="text-red-600 hover:underline cursor-pointer"
                      >
                        O‘chirish
                      </button>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 mb-3">{q.text}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600">
                      <div className={q.correctOption === 'A' ? 'font-bold text-[#059669]' : ''}>A) {q.optionA}</div>
                      <div className={q.correctOption === 'B' ? 'font-bold text-[#059669]' : ''}>B) {q.optionB}</div>
                      <div className={q.correctOption === 'C' ? 'font-bold text-[#059669]' : ''}>C) {q.optionC}</div>
                      <div className={q.correctOption === 'D' ? 'font-bold text-[#059669]' : ''}>D) {q.optionD}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {subView === 'participants' && activeOlympiad && (
        <div>
          <button
            type="button"
            onClick={() => setSubView('list')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 mb-4 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Boshqaruv paneliga qaytish
          </button>
          <h2 className="font-display text-2xl font-bold text-slate-900 mb-6">
            {activeOlympiad.title} — Qatnashchilar va natijalar
          </h2>

          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">O‘quvchi</th>
                  <th className="px-5 py-3.5 font-semibold">Sinf</th>
                  <th className="px-5 py-3.5 font-semibold">To‘lov holati</th>
                  <th className="px-5 py-3.5 font-semibold">Natija</th>
                  <th className="px-5 py-3.5 font-semibold text-right">To‘lovni boshqarish</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {participants.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                      Hali qatnashchilar yo‘q.
                    </td>
                  </tr>
                ) : (
                  participants.map(({ registration, student, attempt }) => (
                    <tr key={registration.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-medium text-slate-900">
                        {student.firstName} {student.lastName}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 tabular-nums">{student.grade}-sinf</td>
                      <td className="px-5 py-3.5 text-xs">
                        <span className="font-medium text-slate-900">
                          {getPaymentLabel(registration.paymentStatus)}
                        </span>
                        {registration.receiptCode && (
                          <span className="font-mono text-slate-400 ml-1.5">({registration.receiptCode})</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs tabular-nums text-slate-700">
                        {attempt?.isSubmitted
                          ? `${attempt.score} / ${attempt.maxScore} (${formatDuration(attempt.durationSeconds)})`
                          : 'Topshirmagan'}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <select
                          value={registration.paymentStatus}
                          onChange={(e) =>
                            handleUpdatePayment(registration.id, e.target.value as PaymentStatus)
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        >
                          <option value="free">Bepul</option>
                          <option value="pending">To‘lov kutilmoqda</option>
                          <option value="paid">To‘langan</option>
                        </select>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {formOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] overflow-y-auto p-4">
          <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-xl shadow-2xl my-6 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h3 className="font-display text-lg font-bold text-slate-900">
                {editingId ? 'Musobaqani tahrirlash' : 'Yangi musobaqa yaratish'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveOlympiad} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Musobaqa nomi</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Fani</label>
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm"
                  >
                    {SUBJECT_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Holati</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as OlympiadStatus)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm"
                  >
                    <option value="active">Faol</option>
                    <option value="upcoming">Kutilayotgan</option>
                    <option value="finished">Tugagan</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Boshlanish sinfi (1–11)</label>
                  <input
                    type="number"
                    min={1}
                    max={11}
                    value={minGrade}
                    onChange={(e) => setMinGrade(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tugash sinfi (1–11)</label>
                  <input
                    type="number"
                    min={1}
                    max={11}
                    value={maxGrade}
                    onChange={(e) => setMaxGrade(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Bosqichlar soni</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={stagesCount}
                    onChange={(e) => setStagesCount(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Narxi (UZS, 0 = Bepul)</label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={priceUzs}
                    onChange={(e) => setPriceUzs(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Davomiyligi (daqiqa)</label>
                  <input
                    type="number"
                    min={5}
                    max={300}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Savollar soni</label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={questionsCount}
                    onChange={(e) => setQuestionsCount(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Qisqacha tavsif</label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Qoidalar</label>
                  <textarea
                    rows={3}
                    required
                    value={rules}
                    onChange={(e) => setRules(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mukofot va sertifikat</label>
                  <input
                    type="text"
                    required
                    value={prizeInfo}
                    onChange={(e) => setPrizeInfo(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2.5 border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 bg-[#1D4ED8] text-white text-sm font-semibold rounded-lg hover:bg-[#1E40AF] disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Saqlanmoqda...' : 'Saqlash'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {credsOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h3 className="font-display text-lg font-bold text-slate-900">
                Login va parolni o‘zgartirish
              </h3>
              <button
                type="button"
                onClick={() => setCredsOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setCredsError('');
                setCredsSuccess('');
                if (newPassword && newPassword !== confirmPassword) {
                  setCredsError('Yangi parol va tasdiqlash paroli mos emas.');
                  return;
                }
                setCredsSaving(true);
                try {
                  const res = await fetch('/api/teacher/credentials', {
                    method: 'PUT',
                    headers: {
                      'Content-Type': 'application/json',
                      'x-teacher-token': teacherToken,
                    },
                    body: JSON.stringify({
                      currentPassword,
                      newUsername,
                      newPassword,
                    }),
                  });
                  const data = await res.json();
                  if (!res.ok) throw new Error(data.error || 'Yangilashda xatolik');
                  onTeacherUpdated(data.teacher);
                  setCurrentPassword('');
                  setNewPassword('');
                  setConfirmPassword('');
                  setCredsSuccess(
                    `Saqlandi! Yangi login: ${data.teacher.username}`,
                  );
                } catch (err) {
                  setCredsError(err instanceof Error ? err.message : 'Xatolik yuz berdi');
                } finally {
                  setCredsSaving(false);
                }
              }}
              className="p-6 space-y-4"
            >
              {credsError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {credsError}
                </div>
              )}
              {credsSuccess && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
                  {credsSuccess}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Joriy parol (tasdiqlash uchun)
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Yangi login (username)
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Yangi parol (o‘zgartirmaslik uchun bo‘sh qoldiring)
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Kamida 4 ta belgi"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Yangi parolni takrorlang
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setCredsOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Yopish
                </button>
                <button
                  type="submit"
                  disabled={credsSaving}
                  className="px-5 py-2 bg-[#1D4ED8] text-white text-sm font-semibold rounded-lg hover:bg-[#1E40AF] disabled:opacity-50 cursor-pointer"
                >
                  {credsSaving ? 'Saqlanmoqda...' : 'Saqlash'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
