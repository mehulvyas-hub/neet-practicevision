import React, { useState } from 'react';
import { StudentResult, SubjectType } from '../types';
import { questionsData } from '../data/questions';
import { Award, CheckCircle2, XCircle, MinusCircle, CheckCircle, RotateCcw, ChevronDown, ChevronUp, BookOpen, AlertCircle, FileDown } from 'lucide-react';
import { generateQuestionsPDF } from '../utils/pdfGenerator';

interface ResultViewProps {
  result: StudentResult;
  onGoHome: () => void;
}

export const ResultView: React.FC<ResultViewProps> = ({ result, onGoHome }) => {
  const [selectedReviewSubject, setSelectedReviewSubject] = useState<SubjectType | 'All'>('All');
  const [showReview, setShowReview] = useState<boolean>(true);

  // Format time taken in minutes & seconds
  const mins = Math.floor(result.timeTakenSeconds / 60);
  const secs = result.timeTakenSeconds % 60;
  const timeTakenFormatted = `${mins}m ${secs}s`;

  // Filter questions for review
  const filteredQuestions = questionsData.filter((q) => {
    if (selectedReviewSubject === 'All') return true;
    return q.subject === selectedReviewSubject;
  });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Auto Sync Banner */}
        <div className="bg-emerald-950/80 border border-emerald-800 text-emerald-200 p-4 rounded-2xl flex items-center justify-between gap-4 shadow-lg">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
            <div className="text-xs sm:text-sm">
              <strong className="text-white block">Test Results Automatically Submitted</strong>
              <span>Your performance report has been transmitted to your teacher's dashboard.</span>
            </div>
          </div>
          <span className="text-[11px] font-mono text-emerald-300 bg-emerald-900/80 px-2.5 py-1 rounded-lg border border-emerald-700 shrink-0 hidden sm:inline-block">
            Synced Real-time
          </span>
        </div>

        {/* Main Result Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-10 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800 pb-6">
            <div>
              <span className="text-xs font-bold text-blue-400 uppercase tracking-widest block mb-1">
                Official NEET Practice Result
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-white">{result.studentName}</h2>
              <p className="text-xs text-slate-400 mt-1 font-mono">
                Access Code Used: <strong className="text-blue-300">{result.code}</strong> · Submitted:{' '}
                {new Date(result.submittedAt).toLocaleTimeString()}
              </p>
            </div>

            {/* Score Badge */}
            <div className="bg-slate-950 border border-slate-800 px-6 py-3.5 rounded-2xl text-center shadow-inner">
              <div className="text-3xl sm:text-4xl font-black text-blue-400 tracking-tight">
                {result.totalScore}{' '}
                <span className="text-base font-normal text-slate-500">/ {result.maxScore}</span>
              </div>
              <div className="text-xs font-bold text-emerald-400 mt-0.5">{result.percentage}% Score</div>
            </div>
          </div>

          {/* Stat Summary Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-6">
            <div className="bg-slate-950/80 border border-slate-800 p-4 rounded-xl text-center">
              <div className="flex items-center justify-center gap-1.5 text-emerald-400 text-xs font-bold mb-1">
                <CheckCircle2 className="w-4 h-4" /> Correct
              </div>
              <div className="text-2xl font-black text-white">{result.totalCorrect}</div>
              <div className="text-[10px] text-slate-500">+{result.totalCorrect * 4} Marks</div>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 p-4 rounded-xl text-center">
              <div className="flex items-center justify-center gap-1.5 text-rose-400 text-xs font-bold mb-1">
                <XCircle className="w-4 h-4" /> Wrong
              </div>
              <div className="text-2xl font-black text-white">{result.totalWrong}</div>
              <div className="text-[10px] text-slate-500">-{result.totalWrong} Marks</div>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 p-4 rounded-xl text-center">
              <div className="flex items-center justify-center gap-1.5 text-slate-400 text-xs font-bold mb-1">
                <MinusCircle className="w-4 h-4" /> Unattempted
              </div>
              <div className="text-2xl font-black text-white">{result.totalUnattempted}</div>
              <div className="text-[10px] text-slate-500">0 Marks</div>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 p-4 rounded-xl text-center">
              <div className="flex items-center justify-center gap-1.5 text-amber-400 text-xs font-bold mb-1">
                <Award className="w-4 h-4" /> Time Taken
              </div>
              <div className="text-2xl font-black text-white">{timeTakenFormatted}</div>
              <div className="text-[10px] text-slate-500">Duration</div>
            </div>
          </div>

          {/* Section Breakdown Grid */}
          <div className="space-y-3">
            <h3 className="text-xs font-extrabold text-slate-300 uppercase tracking-wider">
              Subject-wise Breakdown
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {result.sectionScores.map((sec) => (
                <div key={sec.subject} className="bg-slate-950 border border-slate-800 p-4 rounded-xl space-y-2">
                  <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                    <span className="font-bold text-xs text-white">{sec.subject}</span>
                    <span className="text-xs font-mono font-bold text-blue-400">{sec.score} / 180</span>
                  </div>
                  <div className="text-[11px] text-slate-400 space-y-1">
                    <div className="flex justify-between">
                      <span>Correct:</span>
                      <strong className="text-emerald-400">{sec.correct}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Wrong:</span>
                      <strong className="text-rose-400">{sec.wrong}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Unattempted:</span>
                      <strong className="text-slate-400">{sec.unattempted}</strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Detailed Question Review Accordion */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div className="flex items-center gap-3">
              <BookOpen className="w-5 h-5 text-blue-400" />
              <div>
                <h3 className="text-lg font-bold text-white">Question Answer Review</h3>
                <p className="text-xs text-slate-400">Review your responses against the official answer keys.</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={generateQuestionsPDF}
                className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-3.5 py-2 rounded-xl border border-emerald-500 transition shadow-lg shadow-emerald-950/40 flex items-center gap-2"
                title="Download complete PDF of all 180 questions with answer key"
              >
                <FileDown className="w-4 h-4" />
                Download Questions PDF
              </button>
            </div>

            {/* Subject Filter Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(['All', 'Physics', 'Chemistry', 'Botany', 'Zoology'] as const).map((subj) => (
                <button
                  key={subj}
                  onClick={() => setSelectedReviewSubject(subj)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition shrink-0 ${
                    selectedReviewSubject === subj
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-400'
                  }`}
                >
                  {subj}
                </button>
              ))}
            </div>
          </div>

          {/* List of Questions */}
          <div className="space-y-3">
            {filteredQuestions.map((q, qIndex) => {
              const origIndex = q.id - 1; // 0-based index
              const userAns = result.answers[origIndex];
              const isCorrect = userAns === q.ans;
              const isUnattempted = userAns === null;

              return (
                <div
                  key={q.id}
                  className={`p-4 rounded-xl border transition space-y-3 ${
                    isUnattempted
                      ? 'bg-slate-950/60 border-slate-800'
                      : isCorrect
                      ? 'bg-emerald-950/20 border-emerald-900/60'
                      : 'bg-rose-950/20 border-rose-900/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-blue-400">Q{q.id}.</span>
                      <span className="text-[11px] font-bold text-slate-400 uppercase bg-slate-800 px-2 py-0.5 rounded">
                        {q.subject}
                      </span>
                    </div>

                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1 border ${
                        isUnattempted
                          ? 'bg-slate-800 text-slate-400 border-slate-700'
                          : isCorrect
                          ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                          : 'bg-rose-950 text-rose-300 border-rose-800'
                      }`}
                    >
                      {isUnattempted ? (
                        <>Unattempted (0)</>
                      ) : isCorrect ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" /> Correct (+4)
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3.5 h-3.5" /> Incorrect (-1)
                        </>
                      )}
                    </span>
                  </div>

                  <p className="text-sm text-slate-200 font-medium leading-relaxed">{q.q}</p>

                  {/* Options */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
                    {q.opts.map((opt, oIdx) => {
                      const isOptionSelected = userAns === oIdx;
                      const isOptionCorrectKey = q.ans === oIdx;

                      return (
                        <div
                          key={oIdx}
                          className={`p-2.5 rounded-lg border flex items-center justify-between ${
                            isOptionCorrectKey
                              ? 'bg-emerald-950/70 border-emerald-600 text-emerald-200 font-bold'
                              : isOptionSelected
                              ? 'bg-rose-950/70 border-rose-600 text-rose-200 font-semibold'
                              : 'bg-slate-900/60 border-slate-800/80 text-slate-400'
                          }`}
                        >
                          <span>
                            <strong>{String.fromCharCode(65 + oIdx)}.</strong> {opt}
                          </span>
                          {isOptionCorrectKey && (
                            <span className="text-[10px] bg-emerald-900 text-emerald-300 px-1.5 py-0.5 rounded font-mono">
                              Correct Key
                            </span>
                          )}
                          {isOptionSelected && !isOptionCorrectKey && (
                            <span className="text-[10px] bg-rose-900 text-rose-300 px-1.5 py-0.5 rounded font-mono">
                              Your Choice
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Home Action Banner */}
        <div className="text-center pt-4 space-y-3">
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Note: Your Access Code <strong className="text-blue-300">{result.code}</strong> has expired. To take another test, please request a new Access Code from your teacher.
          </p>
          <button
            onClick={onGoHome}
            className="inline-flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold px-6 py-3 rounded-xl border border-slate-700 transition"
          >
            <RotateCcw className="w-4 h-4" />
            Back to Entry Screen
          </button>
        </div>
      </div>
    </div>
  );
};
