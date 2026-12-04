import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, Trophy, ArrowRight } from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { Navbar, type ActiveTab } from './components/Navbar';
import { TeacherLoginModal } from './components/TeacherLoginModal';
import { OlympiadDetailModal } from './components/OlympiadDetailModal';
import { ExamSessionModal } from './components/ExamSessionModal';
import { LeaderboardView } from './components/LeaderboardView';
import { TeacherDashboard } from './components/TeacherDashboard';
import { DjangoCodeExplorer } from './components/DjangoCodeExplorer';
import { auth } from './firebase';
import {
  ensureFirestoreSeeded,
  fetchOlympiads,
  getSavedTeacherSession,
  logoutTeacher,
} from './services/firestoreDb';
import type { Attempt, Olympiad, OlympiadStatus, Question, Student, TeacherUser } from './types';
import {
  formatGradeRange,
  formatUzs,
  getStatusLabel,
  getStatusTextClass,
} from './utils/format';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('competitions');
  const [teacher, setTeacher] = useState<TeacherUser | null>(null);
  const [olympiads, setOlympiads] = useState<Olympiad[]>([]);
  const [loading, setLoading] = useState(true);
  const [heroImgError, setHeroImgError] = useState(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState<'all' | OlympiadStatus>('all');
  const [gradeFilter, setGradeFilter] = useState<string>('');
  const [subjectFilter, setSubjectFilter] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals
  const [loginOpen, setLoginOpen] = useState(false);
  const [selectedOlympiad, setSelectedOlympiad] = useState<Olympiad | null>(null);
  const [examContext, setExamContext] = useState<{
    olympiad: Olympiad;
    student: Student;
    questions: Omit<Question, 'correctOption'>[];
    existingAttempt: Attempt | null;
  } | null>(null);

  const loadData = useCallback(async () => {
    try {
      const olysList = await fetchOlympiads();
      setOlympiads(olysList);
    } catch {
      setOlympiads([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          await ensureFirestoreSeeded();
          await loadData();
        } catch {
          // Ignore if non-admin Google user
        }
        const saved = getSavedTeacherSession();
        if (saved) {
          setTeacher(saved);
        }
      } else {
        setTeacher(null);
      }
    });
    return () => unsub();
  }, [loadData]);

  const subjects = useMemo(() => {
    return Array.from(new Set(olympiads.map((o) => o.subject)));
  }, [olympiads]);

  const filteredOlympiads = useMemo(() => {
    return olympiads.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (subjectFilter && o.subject !== subjectFilter) return false;
      if (gradeFilter) {
        const g = Number(gradeFilter);
        if (g < o.minGrade || g > o.maxGrade) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        if (
          !o.title.toLowerCase().includes(q) &&
          !o.subject.toLowerCase().includes(q) &&
          !o.description.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [olympiads, statusFilter, gradeFilter, subjectFilter, searchQuery]);

  const handleTeacherLoginSuccess = (tch: TeacherUser) => {
    setTeacher(tch);
    setActiveTab('teacher');
    void loadData();
  };

  const handleTeacherLogout = async () => {
    await logoutTeacher();
    setTeacher(null);
    if (activeTab === 'teacher') setActiveTab('competitions');
  };

  const activeCount = olympiads.filter((o) => o.status === 'active').length;
  const upcomingCount = olympiads.filter((o) => o.status === 'upcoming').length;
  const totalParticipants = olympiads.reduce((sum, o) => sum + (o.participantsCount || 0), 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        teacher={teacher}
        onOpenTeacherLogin={() => setLoginOpen(true)}
        onTeacherLogout={handleTeacherLogout}
      />

      <main className="flex-1">
        {activeTab === 'competitions' && (
          <>
            <section className="max-w-7xl mx-auto px-6 pt-8 pb-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-8 sm:p-10 flex flex-col justify-between">
                  <div>
                    <div className="text-xs font-medium text-[#1D4ED8] mb-3">
                      1–11-sinf o‘quvchilari uchun yagona musobaqa portali
                    </div>
                    <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight text-slate-900 leading-[1.15] [text-wrap:balance] mb-4">
                      Onlayn maktab olimpiadalari va fan musobaqalari
                    </h1>
                    <p className="text-base text-slate-600 leading-relaxed max-w-xl mb-8">
                      O‘qituvchi bazasida ro‘yxatga olingan ism, familiya va sinfingiz bilan musobaqaga kiring,
                      real vaqt taymeri ostida test topshiring va reytingda o‘z o‘rningizni egallang.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <a
                      href="#musobaqalar-royxati"
                      className="px-5 py-2.5 bg-[#1D4ED8] text-white text-sm font-semibold rounded-lg hover:bg-[#1E40AF] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                    >
                      Musobaqalarni ko‘rish
                      <ArrowRight className="w-4 h-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setActiveTab('leaderboard')}
                      className="px-5 py-2.5 border border-slate-300 bg-white text-slate-800 text-sm font-semibold rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Reyting jadvali
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-5 rounded-xl overflow-hidden border border-slate-200 bg-slate-900 min-h-[260px]">
                  {!heroImgError ? (
                    <img
                      src="/src/assets/images/olympiad_hero_hall_1795597433555.jpg"
                      alt="Maktab olimpiadasi imtihon zali"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgError(true)}
                      className="w-full h-full lg:h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-white bg-gradient-to-br from-slate-800 to-slate-950">
                      <Trophy className="w-12 h-12 text-amber-400 mb-3" />
                      <div className="font-display text-lg font-bold">Kelajak Markazi Olimpiadasi</div>
                      <p className="text-xs text-slate-300 mt-1">Bilim va adolatli bellashuv maydoni</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500">Jami musobaqalar</div>
                  <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
                    {olympiads.length} ta
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500">Hozir faol</div>
                  <div className="font-mono text-2xl font-bold text-[#059669] tabular-nums mt-1">
                    {activeCount} ta
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500">Kutilayotgan</div>
                  <div className="font-mono text-2xl font-bold text-[#D97706] tabular-nums mt-1">
                    {upcomingCount} ta
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500">Qatnashchilar</div>
                  <div className="font-mono text-2xl font-bold text-[#1D4ED8] tabular-nums mt-1">
                    {totalParticipants} nafar
                  </div>
                </div>
              </div>
            </section>

            <section id="musobaqalar-royxati" className="max-w-7xl mx-auto px-6 py-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                  <h2 className="font-display text-2xl font-bold text-slate-900">Barcha musobaqalar</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Testga kirish uchun o‘qituvchi bazasida ro‘yxatdan o‘tgan ism, familiya va sinfingizni kiriting.
                  </p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4 mb-8 flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {(
                    [
                      { id: 'all', label: 'Barchasi' },
                      { id: 'active', label: 'Faol' },
                      { id: 'upcoming', label: 'Kutilayotgan' },
                      { id: 'finished', label: 'Tugagan' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setStatusFilter(tab.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        statusFilter === tab.id
                          ? 'bg-white text-slate-900 shadow-sm font-semibold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <select
                  value={gradeFilter}
                  onChange={(e) => setGradeFilter(e.target.value)}
                  aria-label="Sinf bo‘yicha filtrlash"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-[#1D4ED8]"
                >
                  <option value="">Barcha sinflar</option>
                  {Array.from({ length: 11 }, (_, i) => i + 1).map((g) => (
                    <option key={g} value={String(g)}>
                      {g}-sinf
                    </option>
                  ))}
                </select>

                <select
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  aria-label="Fan bo‘yicha filtrlash"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-[#1D4ED8]"
                >
                  <option value="">Barcha fanlar</option>
                  {subjects.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>

                <div className="relative flex-1 min-w-[210px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Musobaqa nomi bo‘yicha qidirish..."
                    className="w-full rounded-lg border border-slate-300 pl-9 pr-3.5 py-2 text-sm focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
              </div>

              {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
                  ))}
                </div>
              ) : olympiads.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
                  <p className="text-slate-600 text-sm mb-4">
                    Hozircha bulutli bazaga musobaqalar qo‘shilmagan. Boshlash va namuna olimpiadalarni yuklash uchun o‘qituvchi paneliga kiring.
                  </p>
                  <button
                    type="button"
                    onClick={() => setLoginOpen(true)}
                    className="px-4 py-2 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] cursor-pointer"
                  >
                    O‘qituvchi panelga kirish
                  </button>
                </div>
              ) : filteredOlympiads.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
                  <p className="text-slate-600 text-sm mb-4">
                    Tanlangan filtrlar bo‘yicha musobaqalar topilmadi.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter('all');
                      setGradeFilter('');
                      setSubjectFilter('');
                      setSearchQuery('');
                    }}
                    className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Filtrlarni tozalash
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredOlympiads.map((item) => (
                    <article
                      key={item.id}
                      className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between hover:border-slate-300 transition-colors"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-3">
                          <span>
                            {item.subject} · {formatGradeRange(item.minGrade, item.maxGrade)}
                          </span>
                          <span className={`font-semibold shrink-0 ${getStatusTextClass(item.status)}`}>
                            {getStatusLabel(item.status)}
                          </span>
                        </div>

                        <h3 className="font-display text-lg font-bold text-slate-900 leading-snug mb-2">
                          {item.title}
                        </h3>
                        <p className="text-sm text-slate-600 line-clamp-2 mb-5">{item.description}</p>
                      </div>

                      <div>
                        <div className="border-t border-slate-100 pt-4 mb-5 grid grid-cols-3 gap-2 text-xs">
                          <div>
                            <div className="text-slate-500">Bosqich / Savol</div>
                            <div className="font-semibold text-slate-900 tabular-nums mt-0.5">
                              {item.stagesCount} / {item.actualQuestionsCount || item.questionsCount} ta
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-500">Davomiylik</div>
                            <div className="font-semibold text-slate-900 tabular-nums mt-0.5">
                              {item.durationMinutes} daq
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-500">Narxi</div>
                            <div className="font-semibold text-slate-900 tabular-nums mt-0.5">
                              {formatUzs(item.priceUzs)}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setSelectedOlympiad(item)}
                          className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors cursor-pointer"
                        >
                          Batafsil / Testga kirish
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {activeTab === 'leaderboard' && <LeaderboardView olympiads={olympiads} />}

        {activeTab === 'teacher' && (
          <TeacherDashboard
            teacher={teacher}
            olympiads={olympiads}
            onRefresh={loadData}
            onLoginSuccess={handleTeacherLoginSuccess}
            onTeacherUpdated={(updated) => setTeacher(updated)}
          />
        )}

        {activeTab === 'django' && <DjangoCodeExplorer />}
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 px-6 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <span>Kelajak Markazi Olimpiadasi — Onlayn Maktab Olimpiadalari va Musobaqalar Platformasi</span>
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => setActiveTab('competitions')} className="hover:text-slate-900 cursor-pointer">
              Musobaqalar
            </button>
            <button type="button" onClick={() => setActiveTab('leaderboard')} className="hover:text-slate-900 cursor-pointer">
              Reyting
            </button>
            <button type="button" onClick={() => setActiveTab('django')} className="hover:text-slate-900 cursor-pointer">
              Django kodi
            </button>
          </div>
        </div>
      </footer>

      <TeacherLoginModal
        isOpen={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSuccess={handleTeacherLoginSuccess}
      />

      {selectedOlympiad && (
        <OlympiadDetailModal
          olympiad={selectedOlympiad}
          onClose={() => setSelectedOlympiad(null)}
          onStartExam={(oly, student, qs, existingAttempt) => {
            setSelectedOlympiad(null);
            setExamContext({ olympiad: oly, student, questions: qs, existingAttempt });
          }}
        />
      )}

      {examContext && (
        <ExamSessionModal
          olympiad={examContext.olympiad}
          questions={examContext.questions}
          student={examContext.student}
          existingAttempt={examContext.existingAttempt}
          onClose={() => setExamContext(null)}
          onSubmitted={loadData}
        />
      )}
    </div>
  );
}
