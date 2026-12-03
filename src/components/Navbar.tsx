import React from 'react';
import type { TeacherUser } from '../types';

export type ActiveTab = 'competitions' | 'leaderboard' | 'teacher' | 'django';

interface NavbarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  teacher: TeacherUser | null;
  onOpenTeacherLogin: () => void;
  onTeacherLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onSelectTab,
  teacher,
  onOpenTeacherLogin,
  onTeacherLogout,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onSelectTab('competitions')}
          className="font-display text-base sm:text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded"
        >
          Kelajak Markazi Olimpiadasi
        </button>

        <div className="flex items-center gap-3 shrink-0">
          {teacher ? (
            <>
              <button
                type="button"
                onClick={() =>
                  onSelectTab(activeTab === 'teacher' ? 'competitions' : 'teacher')
                }
                className="px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {activeTab === 'teacher' ? 'Musobaqalar' : 'O‘qituvchi paneli'}
              </button>
              <button
                type="button"
                onClick={onTeacherLogout}
                className="px-4 py-2 text-xs font-semibold border border-slate-300 text-slate-700 bg-white rounded-lg hover:bg-slate-50 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Chiqish
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenTeacherLogin}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              O‘qituvchi panelga kirish
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
