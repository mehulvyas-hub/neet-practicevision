import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { StudentStartForm } from './components/StudentStartForm';
import { TestInterface } from './components/TestInterface';
import { ResultView } from './components/ResultView';
import { TeacherLoginModal } from './components/TeacherLoginModal';
import { TeacherDashboard } from './components/TeacherDashboard';
import { StudentResult } from './types';

export default function App() {
  const [teacherToken, setTeacherToken] = useState<string | null>(() => {
    return sessionStorage.getItem('teacher_token') || null;
  });

  const [viewState, setViewState] = useState<'start' | 'test' | 'result' | 'teacher_dashboard'>(() => {
    const token = sessionStorage.getItem('teacher_token');
    return token ? 'teacher_dashboard' : 'start';
  });

  const [studentName, setStudentName] = useState<string>('');
  const [uniqueCode, setUniqueCode] = useState<string>('');
  const [restoredSession, setRestoredSession] = useState<any>(null);
  const [activeResult, setActiveResult] = useState<StudentResult | null>(null);
  const [assignedQuestions, setAssignedQuestions] = useState<any[] | null>(null);
  const [assignedUnitTest, setAssignedUnitTest] = useState<any | null>(null);

  // Validation / API Loading States
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState<boolean>(false);

  // Auto-restore student session on page refresh
  useEffect(() => {
    const token = sessionStorage.getItem('teacher_token');
    if (token) return; // Ignore if teacher

    const saved = localStorage.getItem('student_test_session');
    if (saved) {
      try {
        const { name, code } = JSON.parse(saved);
        if (name && code) {
          setIsLoading(true);
          fetch('/api/codes/validate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ studentName: name, code }),
          })
            .then((res) => res.json())
            .then((data) => {
              if (data.valid) {
                setStudentName(data.studentName);
                setUniqueCode(data.code);
                if (data.assignedQuestions) {
                  setAssignedQuestions(data.assignedQuestions);
                }
                if (data.unitTest) {
                  setAssignedUnitTest(data.unitTest);
                }
                if (data.existingSession) {
                  setRestoredSession(data.existingSession);
                }
                setViewState('test');
              } else {
                localStorage.removeItem('student_test_session');
              }
            })
            .catch(() => {
              localStorage.removeItem('student_test_session');
            })
            .finally(() => {
              setIsLoading(false);
            });
        }
      } catch (e) {
        localStorage.removeItem('student_test_session');
      }
    }
  }, []);

  // Start Test with Unique Code Validation
  const handleStartTest = async (nameInput: string, codeInput: string) => {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const res = await fetch('/api/codes/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentName: nameInput, code: codeInput }),
      });

      const data = await res.json();

      if (res.ok && data.valid) {
        setStudentName(data.studentName);
        setUniqueCode(data.code);
        if (data.assignedQuestions) {
          setAssignedQuestions(data.assignedQuestions);
        }
        if (data.unitTest) {
          setAssignedUnitTest(data.unitTest);
        }
        if (data.existingSession) {
          setRestoredSession(data.existingSession);
        }
        localStorage.setItem(
          'student_test_session',
          JSON.stringify({ name: data.studentName, code: data.code })
        );
        setViewState('test');
      } else {
        setErrorMessage(
          data.message ||
            'Invalid or expired Access Code. Please request a new Access Code from your teacher.'
        );
      }
    } catch (err) {
      setErrorMessage('Network error validating code. Please verify your connection and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Submit Test and Auto-Sync Result
  const handleSubmitTest = async (answers: (number | null)[], timeTakenSeconds: number) => {
    setIsLoading(true);
    localStorage.removeItem('student_test_session');
    try {
      const res = await fetch('/api/test/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: uniqueCode,
          studentName,
          answers,
          timeTakenSeconds,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success && data.result) {
        setActiveResult(data.result);
        setViewState('result');
      } else {
        alert('Failed to save test result. Please contact support.');
      }
    } catch (err) {
      console.error('Error submitting test:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Invalidate code if student backs out or abandons
  const handleAbandonTest = async () => {
    localStorage.removeItem('student_test_session');
    if (uniqueCode) {
      try {
        await fetch('/api/codes/invalidate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: uniqueCode }),
        });
      } catch (e) {
        // ignore
      }
    }
    setStudentName('');
    setUniqueCode('');
    setRestoredSession(null);
    setViewState('start');
  };

  // Teacher Login Success Handler
  const handleTeacherLoginSuccess = (token: string) => {
    setTeacherToken(token);
    sessionStorage.setItem('teacher_token', token);
    setIsLoginModalOpen(false);
    setViewState('teacher_dashboard');
  };

  // Teacher Logout Handler
  const handleTeacherLogout = () => {
    setTeacherToken(null);
    sessionStorage.removeItem('teacher_token');
    setViewState('start');
  };

  return (
    <div className="min-h-screen bg-slate-950 font-sans text-slate-100 antialiased selection:bg-blue-500 selection:text-white">
      <Navbar
        studentName={studentName}
        uniqueCode={uniqueCode}
        isTeacherLoggedIn={!!teacherToken}
        onOpenTeacherLogin={() => {
          if (teacherToken) {
            setViewState('teacher_dashboard');
          } else {
            setIsLoginModalOpen(true);
          }
        }}
        onTeacherLogout={handleTeacherLogout}
        onGoHome={() => setViewState(teacherToken ? 'teacher_dashboard' : 'start')}
        testActive={viewState === 'test'}
      />

      {viewState === 'start' && (
        <StudentStartForm
          onStartTest={handleStartTest}
          isLoading={isLoading}
          errorMessage={errorMessage}
          onOpenTeacherLogin={() => setIsLoginModalOpen(true)}
        />
      )}

      {viewState === 'test' && (
        <TestInterface
          studentName={studentName}
          uniqueCode={uniqueCode}
          customQuestions={assignedQuestions || undefined}
          unitTestInfo={assignedUnitTest || undefined}
          initialSession={restoredSession}
          onSubmitTest={handleSubmitTest}
          onAbandonTest={handleAbandonTest}
        />
      )}

      {viewState === 'result' && activeResult && (
        <ResultView
          result={activeResult}
          onGoHome={() => {
            setStudentName('');
            setUniqueCode('');
            setActiveResult(null);
            setViewState('start');
          }}
        />
      )}

      {viewState === 'teacher_dashboard' && teacherToken && (
        <TeacherDashboard
          teacherToken={teacherToken}
          onLogout={handleTeacherLogout}
        />
      )}

      {/* Teacher Private Login Modal */}
      <TeacherLoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        onLoginSuccess={handleTeacherLoginSuccess}
      />
    </div>
  );
}
