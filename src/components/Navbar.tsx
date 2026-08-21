import React from 'react';
import { Shield, UserCheck, BookOpen, Key, LogOut } from 'lucide-react';

interface NavbarProps {
  studentName?: string;
  uniqueCode?: string;
  isTeacherLoggedIn: boolean;
  onOpenTeacherLogin: () => void;
  onTeacherLogout: () => void;
  onGoHome: () => void;
  testActive: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  studentName,
  uniqueCode,
  isTeacherLoggedIn,
  onOpenTeacherLogin,
  onTeacherLogout,
  onGoHome,
  testActive,
}) => {
  return (
    <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-30 shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <div 
          onClick={() => !testActive && onGoHome()}
          className={`flex items-center gap-3 ${!testActive ? 'cursor-pointer hover:opacity-90' : ''}`}
        >
          <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center font-bold text-white shadow-lg shadow-blue-500/20">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-extrabold text-lg tracking-tight text-white flex items-center gap-2">
              NEET Practice Test
              <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30 font-medium">
                180 Questions
              </span>
            </h1>
            <p className="text-xs text-slate-400">Physics · Chemistry · Botany · Zoology</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {studentName && testActive && (
            <div className="hidden sm:flex items-center gap-3 bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300">
              <span className="flex items-center gap-1.5 text-slate-200 font-semibold">
                <UserCheck className="w-4 h-4 text-emerald-400" />
                {studentName}
              </span>
              <span className="text-slate-500">|</span>
              <span className="font-mono text-blue-400 font-bold bg-blue-950/80 px-2 py-0.5 rounded border border-blue-800/50">
                Access Code: {uniqueCode}
              </span>
            </div>
          )}

          {isTeacherLoggedIn ? (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 bg-purple-950/80 border border-purple-800/60 px-3 py-1.5 rounded-lg text-xs text-purple-200">
                <Shield className="w-4 h-4 text-purple-400" />
                <span className="font-bold">Teacher: Ghost</span>
              </div>
              <button
                onClick={onTeacherLogout}
                className="flex items-center gap-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 px-3 py-1.5 rounded-lg border border-slate-700 transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                Logout
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenTeacherLogin}
              className="flex items-center gap-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-semibold px-3.5 py-2 rounded-lg shadow-sm transition border border-purple-400/30"
            >
              <Key className="w-3.5 h-3.5" />
              Teacher Login
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
