import React, { useState, useEffect, useRef } from 'react';
import { Question, SubjectType, ChatMessage, UnitTest } from '../types';
import { questionsData } from '../data/questions';
import { Clock, Bookmark, ChevronLeft, ChevronRight, Send, User, RotateCcw, AlertCircle, CheckCircle2, Camera, Video, VideoOff, ShieldCheck, MessageSquare, MessageCircle, X, ShieldAlert, FolderKanban } from 'lucide-react';

interface TestInterfaceProps {
  studentName: string;
  uniqueCode: string;
  customQuestions?: Question[];
  unitTestInfo?: UnitTest | null;
  initialSession?: {
    currentQuestionIndex?: number;
    answers?: (number | null)[];
    marked?: boolean[];
    visited?: boolean[];
    timeLeftSeconds?: number;
    chatMessages?: ChatMessage[];
  } | null;
  onSubmitTest: (answers: (number | null)[], timeTakenSeconds: number) => void;
  onAbandonTest: () => void;
}

export const TestInterface: React.FC<TestInterfaceProps> = ({
  studentName,
  uniqueCode,
  customQuestions,
  unitTestInfo,
  initialSession,
  onSubmitTest,
  onAbandonTest,
}) => {
  const questions = customQuestions && customQuestions.length > 0 ? customQuestions : questionsData;
  const TOTAL_TIME_SECONDS = unitTestInfo?.timeLimitMinutes ? unitTestInfo.timeLimitMinutes * 60 : 180 * 60;

  const [timeLeft, setTimeLeft] = useState<number>(() =>
    initialSession && typeof initialSession.timeLeftSeconds === 'number'
      ? initialSession.timeLeftSeconds
      : TOTAL_TIME_SECONDS
  );
  const [currentIdx, setCurrentIdx] = useState<number>(() =>
    initialSession && typeof initialSession.currentQuestionIndex === 'number'
      ? initialSession.currentQuestionIndex
      : 0
  );
  const [answers, setAnswers] = useState<(number | null)[]>(() =>
    initialSession && Array.isArray(initialSession.answers)
      ? initialSession.answers
      : Array(questions.length).fill(null)
  );
  const [marked, setMarked] = useState<boolean[]>(() =>
    initialSession && Array.isArray(initialSession.marked)
      ? initialSession.marked
      : Array(questions.length).fill(false)
  );
  const [visited, setVisited] = useState<boolean[]>(() => {
    if (initialSession && Array.isArray(initialSession.visited)) {
      return initialSession.visited;
    }
    const v = Array(questions.length).fill(false);
    v[0] = true;
    return v;
  });
  const [showSubmitModal, setShowSubmitModal] = useState<boolean>(false);
  const [selectedSubject, setSelectedSubject] = useState<SubjectType>(
    () => questions[initialSession?.currentQuestionIndex || 0]?.subject || 'Physics'
  );

  // Anti-Cheating Live Camera Proctoring State & Refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Live Proctor Chat State
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() =>
    initialSession && Array.isArray(initialSession.chatMessages)
      ? initialSession.chatMessages
      : []
  );
  const [chatInput, setChatInput] = useState<string>('');
  const [isChatOpen, setIsChatOpen] = useState<boolean>(false);
  const [hasUnreadChat, setHasUnreadChat] = useState<boolean>(false);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  // Initialize Student Live Camera Stream
  const startCamera = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraActive(false);
      setCameraError('Camera access is not supported or restricted in this environment.');
      return;
    }

    try {
      let activeStream: MediaStream;
      try {
        activeStream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 480 }, height: { ideal: 360 }, facingMode: 'user' },
          audio: false,
        });
      } catch (e) {
        activeStream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      setStream(activeStream);
      if (videoRef.current) {
        videoRef.current.srcObject = activeStream;
        videoRef.current.play().catch(() => {});
      }
      setCameraActive(true);
      setCameraError(null);
    } catch (err: any) {
      console.warn('Camera access denied or unmounted:', err);
      setCameraActive(false);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setCameraError('Camera permission blocked in browser. Click the lock icon in the address bar to allow camera.');
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        setCameraError('Camera is currently in use by another application.');
      } else {
        setCameraError('Please allow camera access for anti-cheating test proctoring.');
      }
    }
  };

  useEffect(() => {
    startCamera();

    return () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  useEffect(() => {
    if (cameraActive && stream && videoRef.current) {
      if (videoRef.current.srcObject !== stream) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
      }
    }
  }, [cameraActive, stream]);

  // Helper to grab lightweight JPEG frame snapshot for teacher dashboard (320x240, 0.45 quality ~4KB)
  const captureFrameSnapshot = (): string | null => {
    try {
      if (!videoRef.current || !canvasRef.current || !telemetryRef.current.cameraActive) {
        return null;
      }
      const video = videoRef.current;
      // Ensure video is playing and actively rendering decoded frame dimensions
      if (video.paused || video.ended || !video.videoWidth || !video.videoHeight) {
        return null;
      }

      const canvas = canvasRef.current;
      canvas.width = 320;
      canvas.height = 240;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(video, 0, 0, 320, 240);
      return canvas.toDataURL('image/jpeg', 0.45);
    } catch (e) {
      return null;
    }
  };

  // Format seconds into HH:MM:SS digital clock
  const formatHHMMSS = (totalSecs: number): string => {
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    const pad = (num: number) => String(num).padStart(2, '0');
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  };

  // Timer countdown hook
  useEffect(() => {
    const timerId = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timerId);
          onSubmitTest(answers, TOTAL_TIME_SECONDS);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timerId);
  }, [answers, onSubmitTest]);

  // Track visited questions
  useEffect(() => {
    setVisited((prev) => {
      if (prev[currentIdx]) return prev;
      const next = [...prev];
      next[currentIdx] = true;
      return next;
    });
  }, [currentIdx]);

  // Auto-scroll chat box
  useEffect(() => {
    if (chatBottomRef.current && isChatOpen) {
      chatBottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, isChatOpen]);

  // Keep ref to latest state so timer interval doesn't teardown every second
  const telemetryRef = useRef({
    uniqueCode,
    studentName,
    currentIdx,
    answers,
    marked,
    visited,
    timeLeft,
    cameraActive,
    isChatOpen,
  });

  useEffect(() => {
    telemetryRef.current = {
      uniqueCode,
      studentName,
      currentIdx,
      answers,
      marked,
      visited,
      timeLeft,
      cameraActive,
      isChatOpen,
    };
  });

  const isSyncingRef = useRef<boolean>(false);
  const isStreamingFrameRef = useRef<boolean>(false);

  // Dedicated High-FPS Live Camera Video Call Stream (~12.5 FPS, ultra-smooth & lag-free)
  useEffect(() => {
    if (!cameraActive || !uniqueCode) return;

    const streamInterval = setInterval(async () => {
      if (isStreamingFrameRef.current) return;
      const frame = captureFrameSnapshot();
      if (!frame) return;

      isStreamingFrameRef.current = true;
      try {
        await fetch('/api/test/camera-stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: uniqueCode,
            cameraFrame: frame,
            cameraActive: true,
          }),
        });
      } catch (e) {
        // silent camera stream error handling
      } finally {
        isStreamingFrameRef.current = false;
      }
    }, 80); // ~12.5 FPS video feed

    return () => clearInterval(streamInterval);
  }, [cameraActive, uniqueCode]);

  // Live Telemetry Sync to Teacher Dashboard (questions, answers, time left, chat)
  useEffect(() => {
    const sendProgressUpdate = async () => {
      if (isSyncingRef.current) return;
      const { uniqueCode, studentName, currentIdx, answers, marked, visited, timeLeft, cameraActive, isChatOpen } = telemetryRef.current;
      if (!uniqueCode) return;

      isSyncingRef.current = true;
      const curQ = questionsData[currentIdx];

      try {
        const res = await fetch('/api/test/progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: uniqueCode,
            studentName,
            currentQuestionIndex: currentIdx,
            currentQuestionId: curQ ? curQ.id : currentIdx + 1,
            currentSubject: curQ ? curQ.subject : 'Physics',
            answers,
            marked,
            visited,
            timeLeftSeconds: timeLeft,
            cameraActive,
          }),
        });

        if (res.status === 403 || res.status === 404) {
          const errData = await res.json().catch(() => ({}));
          if (errData.revoked || errData.error) {
            alert(errData.error || 'Your Access Code has been revoked or deleted by the teacher.');
            onAbandonTest();
            return;
          }
        }

        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.chatMessages)) {
            setChatMessages((prev) => {
              if (data.chatMessages.length > prev.length) {
                const latest = data.chatMessages[data.chatMessages.length - 1];
                if (latest.sender === 'teacher' && !isChatOpen) {
                  setHasUnreadChat(true);
                }
              }
              return data.chatMessages;
            });
          }
        }
      } catch (e) {
        // silent sync error handling
      } finally {
        isSyncingRef.current = false;
      }
    };

    sendProgressUpdate();

    const intervalId = setInterval(sendProgressUpdate, 2000);
    return () => clearInterval(intervalId);
  }, []);

  // Send Student Chat Message to Teacher
  const handleSendStudentChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !uniqueCode) return;
    const text = chatInput.trim();
    setChatInput('');

    try {
      const res = await fetch('/api/chat/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: uniqueCode,
          sender: 'student',
          senderName: studentName,
          text,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.chatMessages)) {
          setChatMessages(data.chatMessages);
        }
      }
    } catch (err) {
      console.error('Error sending student chat:', err);
    }
  };

  // Warn on browser refresh/exit to preserve test integrity
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = 'Leaving or reloading will submit your test and invalidate your Access Code. Are you sure?';
      return e.returnValue;
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  const currentQ: Question | undefined = questions[currentIdx];

  // Option select
  const handleSelectOption = (optIdx: number) => {
    const updated = [...answers];
    updated[currentIdx] = optIdx;
    setAnswers(updated);
  };

  // Clear Response
  const handleClearOption = () => {
    const updatedAnswers = [...answers];
    updatedAnswers[currentIdx] = null;
    setAnswers(updatedAnswers);

    const updatedMarked = [...marked];
    updatedMarked[currentIdx] = false;
    setMarked(updatedMarked);
  };

  // Save & Next
  const handleSaveAndNext = () => {
    if (currentIdx < questions.length - 1) {
      setCurrentIdx((prev) => prev + 1);
    }
  };

  // Mark for Review & Next
  const handleMarkForReviewAndNext = () => {
    const updatedMarked = [...marked];
    updatedMarked[currentIdx] = true;
    setMarked(updatedMarked);

    if (currentIdx < questions.length - 1) {
      setCurrentIdx((prev) => prev + 1);
    }
  };

  // Switch Subject
  const handleSwitchSubject = (subj: SubjectType) => {
    setSelectedSubject(subj);
    const firstSubjIdx = questions.findIndex((q) => q.subject === subj);
    if (firstSubjIdx !== -1) {
      setCurrentIdx(firstSubjIdx);
    }
  };

  // Update subject tab when question index changes
  useEffect(() => {
    if (currentQ && currentQ.subject !== selectedSubject) {
      setSelectedSubject(currentQ.subject);
    }
  }, [currentIdx, currentQ, selectedSubject]);

  // Statistics calculation for Official NTA Palette
  const answeredCount = answers.filter((a, i) => a !== null && !marked[i]).length;
  const answeredAndMarkedCount = answers.filter((a, i) => a !== null && marked[i]).length;
  const markedForReviewCount = answers.filter((a, i) => a === null && marked[i]).length;
  const notAnsweredCount = answers.filter((a, i) => a === null && visited[i] && !marked[i]).length;
  const notVisitedCount = visited.filter((v) => !v).length;

  const isTimeCritical = timeLeft < 5 * 60; // < 5 mins

  return (
    <div className="min-h-screen bg-[#f4f6f9] text-slate-800 flex flex-col font-sans select-none">
      {/* Official NTA Blue Top Header Banner */}
      <header className="bg-[#1b365d] text-white border-b-2 border-slate-700 sticky top-0 z-30 shadow-md">
        <div className="max-w-[1500px] mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* NTA / NEET Exam Branding */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded bg-white p-1 flex items-center justify-center font-black text-[#1b365d] text-xs shadow">
              NTA
            </div>
            <div>
              <h1 className="font-extrabold text-sm sm:text-base tracking-wide uppercase text-white flex items-center gap-2">
                <span>NATIONAL TESTING AGENCY (NTA) — {unitTestInfo ? unitTestInfo.unitName : 'NEET (UG) PRACTICE TEST'}</span>
              </h1>
              <p className="text-[11px] text-blue-200">
                {unitTestInfo ? `${unitTestInfo.subject} • ${questions.length} Questions • ${unitTestInfo.timeLimitMinutes} Mins` : 'Official Computer Based Test (CBT) Examination Interface'}
              </p>
            </div>
          </div>

          {/* Candidate Profile Details & Timer */}
          <div className="flex items-center gap-4">
            {/* Candidate Box */}
            <div className="hidden md:flex items-center gap-2.5 bg-[#102442] border border-blue-400/30 px-3 py-1.5 rounded text-xs">
              <div className="w-8 h-8 rounded-full bg-slate-300 text-slate-800 flex items-center justify-center font-bold shrink-0">
                <User className="w-4 h-4 text-[#1b365d]" />
              </div>
              <div>
                <div className="font-bold text-white leading-tight">{studentName}</div>
                <div className="text-[10px] font-mono text-blue-300">Access Code: {uniqueCode}</div>
              </div>
            </div>

            {/* HH:MM:SS Digital Clock Timer Box */}
            <div
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded border font-mono font-bold text-sm sm:text-base shadow ${
                isTimeCritical
                  ? 'bg-red-700 text-white border-red-500 animate-pulse'
                  : 'bg-white text-[#1b365d] border-slate-300'
              }`}
            >
              <Clock className={`w-4 h-4 ${isTimeCritical ? 'text-white' : 'text-[#1b365d]'}`} />
              <div>
                <span className="text-[10px] block font-sans uppercase font-normal text-slate-500 leading-none">
                  Time Left
                </span>
                <span className="tracking-widest">{formatHHMMSS(timeLeft)}</span>
              </div>
            </div>

            {/* Submit Test Button */}
            <button
              onClick={() => setShowSubmitModal(true)}
              className="bg-[#28a745] hover:bg-[#218838] text-white font-bold text-xs px-4 py-2 rounded shadow transition flex items-center gap-1.5 border border-emerald-400/30"
            >
              <Send className="w-3.5 h-3.5" />
              Submit Test
            </button>
          </div>
        </div>

        {/* NTA Subject Tabs Bar */}
        <div className="bg-[#102442] border-t border-blue-900/80 px-4 py-1.5">
          <div className="max-w-[1500px] mx-auto flex items-center gap-2 overflow-x-auto no-scrollbar">
            <span className="text-xs font-bold text-blue-200 mr-2 shrink-0">Sections:</span>
            {(['Physics', 'Chemistry', 'Botany', 'Zoology'] as SubjectType[]).map((subj) => {
              const isActive = selectedSubject === subj;
              const countInSubj = questions.filter((q) => q.subject === subj).length;
              const answeredInSubj = questions.filter(
                (q, idx) => q.subject === subj && answers[idx] !== null
              ).length;

              return (
                <button
                  key={subj}
                  onClick={() => handleSwitchSubject(subj)}
                  className={`px-4 py-1.5 rounded text-xs font-bold transition flex items-center gap-2 shrink-0 border ${
                    isActive
                      ? 'bg-white text-[#1b365d] border-white shadow'
                      : 'bg-[#1b365d] hover:bg-blue-900 text-blue-100 border-blue-800'
                  }`}
                >
                  <span>{subj}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded font-mono ${
                      isActive ? 'bg-[#1b365d] text-white' : 'bg-blue-950 text-blue-200'
                    }`}
                  >
                    {answeredInSubj}/{countInSubj}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Body Grid */}
      <main className="max-w-[1500px] mx-auto w-full p-3 sm:p-4 flex-1 grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Left Column: Question Area & Controls (3 Cols) */}
        <div className="lg:col-span-3 flex flex-col space-y-3">
          {/* Question Card Frame */}
          <div className="bg-white border border-slate-300 rounded shadow-sm p-4 sm:p-6 flex-1 flex flex-col justify-between">
            <div>
              {/* Question Header & Marking Scheme */}
              <div className="flex flex-wrap items-center justify-between border-b border-slate-200 pb-3 mb-4 gap-2">
                <div className="flex items-center gap-2">
                  <span className="bg-[#1b365d] text-white px-2.5 py-0.5 rounded text-xs font-bold tracking-wide uppercase">
                    Question No. {questionsData.length > 0 ? currentIdx + 1 : 0}
                  </span>
                  {currentQ && (
                    <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                      {currentQ.subject}
                    </span>
                  )}
                </div>

                <div className="text-xs text-slate-600 font-medium bg-slate-50 border border-slate-200 px-3 py-1 rounded">
                  Marks for correct answer: <strong className="text-emerald-700">+4</strong> | Negative marks:{' '}
                  <strong className="text-red-600">-1</strong>
                </div>
              </div>

              {!currentQ ? (
                <div className="p-12 text-center space-y-3 my-4 bg-slate-50 border border-dashed border-slate-300 rounded-xl">
                  <AlertCircle className="w-10 h-10 text-slate-400 mx-auto" />
                  <h3 className="text-base font-bold text-slate-800">No Questions Available</h3>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    There are currently no questions in this test. All questions have been removed.
                  </p>
                </div>
              ) : (
                <>
                  {/* Question Text */}
                  <div className="text-sm sm:text-base font-medium text-slate-900 leading-relaxed mb-6">
                    <p className="whitespace-pre-line">{currentQ.q}</p>
                  </div>

                  {/* Options List */}
                  <div className="space-y-2.5">
                    {currentQ.opts.map((optText, optIdx) => {
                      const isSelected = answers[currentIdx] === optIdx;
                      const optionLabel = `(${optIdx + 1})`; // (1), (2), (3), (4) as in NTA NEET exam

                      return (
                        <label
                          key={optIdx}
                          onClick={() => handleSelectOption(optIdx)}
                          className={`flex items-start gap-3 p-3 rounded border text-sm cursor-pointer transition ${
                            isSelected
                              ? 'bg-blue-50 border-blue-600 text-slate-900 font-semibold shadow-xs'
                              : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-800'
                          }`}
                        >
                          <input
                            type="radio"
                            name={`question-${currentIdx}`}
                            checked={isSelected}
                            onChange={() => handleSelectOption(optIdx)}
                            className="mt-0.5 text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                          />
                          <span className="font-bold text-slate-700 min-w-[24px]">{optionLabel}</span>
                          <span className="leading-snug">{optText}</span>
                        </label>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {/* Official NTA CBT Bottom Action Buttons Bar */}
            <div className="pt-4 mt-6 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
              {/* Left Action Buttons */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleMarkForReviewAndNext}
                  className="bg-[#7030a0] hover:bg-[#5c2785] text-white font-semibold text-xs px-3.5 py-2.5 rounded shadow-xs transition flex items-center gap-1"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  Mark for Review & Next
                </button>

                <button
                  onClick={handleClearOption}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs px-3.5 py-2.5 rounded border border-slate-300 shadow-xs transition"
                >
                  Clear Response
                </button>
              </div>

              {/* Right Action Buttons */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setCurrentIdx((prev) => Math.max(0, prev - 1))}
                  disabled={currentIdx === 0}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs px-3.5 py-2.5 rounded border border-slate-300 shadow-xs transition disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Previous
                </button>

                <button
                  onClick={handleSaveAndNext}
                  className="bg-[#28a745] hover:bg-[#218838] text-white font-bold text-xs px-5 py-2.5 rounded shadow transition flex items-center gap-1"
                >
                  Save & Next
                  <ChevronRight className="w-4 h-4" />
                </button>

                <button
                  onClick={() => setShowSubmitModal(true)}
                  className="bg-[#dc3545] hover:bg-[#c82333] text-white font-bold text-xs px-4 py-2.5 rounded shadow transition"
                >
                  Submit
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Question Palette Sidebar (1 Col) */}
        <div className="lg:col-span-1 flex flex-col space-y-3">
          {/* Hidden Canvas for Frame Capture */}
          <canvas ref={canvasRef} className="hidden" />

          {/* Anti-Cheating Live Camera Proctoring Box */}
          <div className="bg-slate-900 border border-slate-800 rounded shadow p-3 space-y-2 text-slate-100">
            <div className="flex items-center justify-between text-xs font-bold">
              <div className="flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-rose-400" />
                <span>Live Camera Proctoring</span>
              </div>
              {cameraActive ? (
                <span className="bg-emerald-950 text-emerald-300 border border-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                  Live
                </span>
              ) : (
                <span className="bg-amber-950 text-amber-300 border border-amber-800 text-[10px] font-bold px-2 py-0.5 rounded">
                  Pending
                </span>
              )}
            </div>

            <div className="relative bg-slate-950 rounded border border-slate-800 aspect-video overflow-hidden flex items-center justify-center">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover -scale-x-100 ${cameraActive ? 'block' : 'hidden'}`}
              />
              {!cameraActive && (
                <div className="text-center p-3 space-y-1.5 z-10">
                  <VideoOff className="w-6 h-6 text-amber-400 mx-auto" />
                  <p className="text-[11px] text-slate-300 leading-tight">
                    {cameraError || 'Requesting camera access...'}
                  </p>
                  <button
                    type="button"
                    onClick={startCamera}
                    className="mt-1 bg-rose-600 hover:bg-rose-500 text-white font-bold text-[10px] px-3 py-1.5 rounded transition inline-flex items-center gap-1 shadow cursor-pointer"
                  >
                    <Camera className="w-3 h-3" />
                    Allow Camera Access
                  </button>
                </div>
              )}
              <div className="absolute bottom-1 left-1 bg-slate-900/80 backdrop-blur-xs px-1.5 py-0.5 rounded text-[9px] text-slate-300 font-mono">
                Student Self-View
              </div>
            </div>
            <p className="text-[10px] text-slate-400 leading-snug">
              🛡️ Anti-cheating enabled. Your live video feed is transmitted continuously to your teacher's proctoring dashboard.
            </p>
          </div>

          {/* Candidate Summary Panel */}
          <div className="bg-white border border-slate-300 rounded shadow-sm p-3 flex items-center gap-3">
            <div className="w-12 h-12 bg-slate-200 border border-slate-300 rounded flex items-center justify-center font-bold text-[#1b365d] shrink-0">
              <User className="w-6 h-6" />
            </div>
            <div className="overflow-hidden text-xs">
              <div className="font-bold text-slate-900 truncate">{studentName}</div>
              <div className="text-[11px] text-slate-600 font-mono">Code: {uniqueCode}</div>
              <div className="text-[10px] text-emerald-700 font-semibold mt-0.5">Exam: NEET (UG)</div>
            </div>
          </div>

          {/* Official NTA Question Status Palette Legend Box */}
          <div className="bg-white border border-slate-300 rounded shadow-sm p-3 text-xs space-y-2">
            <h3 className="font-bold text-slate-900 border-b border-slate-200 pb-1.5 text-xs uppercase tracking-wide">
              Question Palette Status
            </h3>

            <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-700">
              {/* Not Visited */}
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded border border-slate-400 bg-white text-slate-800 font-bold flex items-center justify-center text-[10px] shadow-2xs">
                  {notVisitedCount}
                </span>
                <span>Not Visited</span>
              </div>

              {/* Not Answered */}
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded bg-[#dc3545] text-white font-bold flex items-center justify-center text-[10px] shadow-2xs">
                  {notAnsweredCount}
                </span>
                <span>Not Answered</span>
              </div>

              {/* Answered */}
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded bg-[#28a745] text-white font-bold flex items-center justify-center text-[10px] shadow-2xs">
                  {answeredCount}
                </span>
                <span>Answered</span>
              </div>

              {/* Marked for Review */}
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded bg-[#7030a0] text-white font-bold flex items-center justify-center text-[10px] shadow-2xs">
                  {markedForReviewCount}
                </span>
                <span>Marked for Review</span>
              </div>

              {/* Answered & Marked for Review */}
              <div className="col-span-2 flex items-center gap-2 pt-1 border-t border-slate-100">
                <span className="w-6 h-6 rounded bg-[#7030a0] text-white font-bold flex items-center justify-center text-[10px] relative shadow-2xs shrink-0">
                  {answeredAndMarkedCount}
                  <span className="w-2 h-2 rounded-full bg-[#28a745] border border-white absolute -bottom-0.5 -right-0.5" />
                </span>
                <span className="leading-tight text-[10px]">
                  Answered & Marked for Review (will be evaluated)
                </span>
              </div>
            </div>
          </div>

          {/* Question Palette Grid Box */}
          <div className="bg-white border border-slate-300 rounded shadow-sm p-3 flex-1 flex flex-col space-y-2">
            <div className="flex items-center justify-between border-b border-slate-200 pb-1.5 text-xs font-bold text-slate-900">
              <span>Choose a Question</span>
              <span className="text-[11px] text-slate-500 font-mono">{questionsData.length} Total</span>
            </div>

            {/* Question Grid Buttons */}
            <div className="max-h-[360px] overflow-y-auto pr-1 grid grid-cols-5 gap-1.5 pt-1">
              {questionsData.map((q, i) => {
                const isAns = answers[i] !== null;
                const isM = marked[i];
                const isVis = visited[i];
                const isCurr = i === currentIdx;

                // NTA Color scheme determine:
                // 1. Answered & Marked for Review: Purple with green dot
                // 2. Answered: Green
                // 3. Marked for Review: Purple
                // 4. Not Answered: Red (visited, no answer)
                // 5. Not Visited: White with border
                let bgStyle = 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100';
                let hasDot = false;

                if (isAns && isM) {
                  bgStyle = 'bg-[#7030a0] text-white font-bold';
                  hasDot = true;
                } else if (isAns && !isM) {
                  bgStyle = 'bg-[#28a745] text-white font-bold';
                } else if (!isAns && isM) {
                  bgStyle = 'bg-[#7030a0] text-white font-bold';
                } else if (!isAns && isVis) {
                  bgStyle = 'bg-[#dc3545] text-white font-bold';
                }

                return (
                  <button
                    key={i}
                    onClick={() => setCurrentIdx(i)}
                    className={`h-8 rounded text-xs font-bold transition flex items-center justify-center relative ${bgStyle} ${
                      isCurr ? 'ring-2 ring-blue-600 ring-offset-1 z-10' : ''
                    }`}
                  >
                    {i + 1}
                    {hasDot && (
                      <span className="w-2 h-2 rounded-full bg-[#28a745] border border-white absolute -bottom-0.5 -right-0.5" />
                    )}
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => setShowSubmitModal(true)}
              className="w-full mt-auto bg-[#28a745] hover:bg-[#218838] text-white font-bold text-xs py-2.5 rounded shadow transition flex items-center justify-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              Submit Final Test
            </button>
          </div>
        </div>
      </main>

      {/* Official NTA Test Submit Confirmation Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-300 rounded-lg max-w-lg w-full p-6 space-y-5 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center gap-3 border-b border-slate-200 pb-3">
              <div className="w-10 h-10 rounded-full bg-emerald-100 border border-emerald-300 flex items-center justify-center text-emerald-700 shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Test Submission Confirmation</h3>
                <p className="text-xs text-slate-600">Please review your examination summary before submitting.</p>
              </div>
            </div>

            {/* Official Exam Summary Table */}
            <div className="border border-slate-300 rounded overflow-hidden text-xs">
              <table className="w-full text-left divide-y divide-slate-200">
                <thead className="bg-slate-100 text-slate-700 font-bold">
                  <tr>
                    <th className="p-2.5">Status Description</th>
                    <th className="p-2.5 text-right">No. of Questions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-800">
                  <tr>
                    <td className="p-2.5 flex items-center gap-2">
                      <span className="w-3 h-3 bg-[#28a745] rounded-xs" /> Answered
                    </td>
                    <td className="p-2.5 text-right font-bold text-[#28a745]">{answeredCount}</td>
                  </tr>
                  <tr>
                    <td className="p-2.5 flex items-center gap-2">
                      <span className="w-3 h-3 bg-[#dc3545] rounded-xs" /> Not Answered
                    </td>
                    <td className="p-2.5 text-right font-bold text-[#dc3545]">{notAnsweredCount}</td>
                  </tr>
                  <tr>
                    <td className="p-2.5 flex items-center gap-2">
                      <span className="w-3 h-3 bg-[#7030a0] rounded-xs" /> Marked for Review
                    </td>
                    <td className="p-2.5 text-right font-bold text-[#7030a0]">{markedForReviewCount}</td>
                  </tr>
                  <tr>
                    <td className="p-2.5 flex items-center gap-2">
                      <span className="w-3 h-3 bg-[#7030a0] rounded-xs relative">
                        <span className="w-1.5 h-1.5 bg-[#28a745] rounded-full absolute -bottom-0.5 -right-0.5" />
                      </span>
                      Answered & Marked for Review
                    </td>
                    <td className="p-2.5 text-right font-bold text-[#7030a0]">{answeredAndMarkedCount}</td>
                  </tr>
                  <tr>
                    <td className="p-2.5 flex items-center gap-2">
                      <span className="w-3 h-3 border border-slate-400 bg-white rounded-xs" /> Not Visited
                    </td>
                    <td className="p-2.5 text-right font-bold text-slate-600">{notVisitedCount}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs p-3 rounded flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                <strong>Attention:</strong> Once submitted, you cannot change your responses. Your Access Code will expire immediately.
              </span>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setShowSubmitModal(false)}
                className="bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold px-4 py-2 rounded transition"
              >
                Close / Continue Test
              </button>
              <button
                onClick={() => {
                  setShowSubmitModal(false);
                  onSubmitTest(answers, TOTAL_TIME_SECONDS - timeLeft);
                }}
                className="bg-[#28a745] hover:bg-[#218838] text-white text-xs font-bold px-5 py-2 rounded shadow transition"
              >
                Confirm Submission
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Proctor Chat Floating Trigger Button & Window */}
      <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2">
        {/* Chat Popup Box */}
        {isChatOpen && (
          <div className="w-80 sm:w-96 bg-white border border-slate-300 rounded-lg shadow-2xl overflow-hidden flex flex-col h-96 animate-in slide-in-from-bottom-5">
            {/* Header */}
            <div className="bg-[#1b365d] text-white p-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <div>
                  <h4 className="text-xs font-bold leading-tight">Live Proctor Chat</h4>
                  <p className="text-[10px] text-blue-200">Direct channel with Exam Invigilator</p>
                </div>
              </div>
              <button
                onClick={() => setIsChatOpen(false)}
                className="text-slate-300 hover:text-white p-1 rounded hover:bg-white/10 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Message List */}
            <div className="flex-1 p-3 overflow-y-auto space-y-2.5 bg-slate-50 text-xs">
              {chatMessages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-1.5 text-center px-4">
                  <MessageSquare className="w-8 h-8 text-slate-300" />
                  <p className="text-xs font-medium text-slate-600">No chat messages yet</p>
                  <p className="text-[11px] text-slate-400 leading-tight">
                    You can send questions or warnings directly to your teacher/proctor during the test.
                  </p>
                </div>
              ) : (
                chatMessages.map((msg) => {
                  const isTeacher = msg.sender === 'teacher';
                  const msgTime = new Date(msg.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isTeacher ? 'items-start' : 'items-end'}`}
                    >
                      <div className="flex items-center gap-1.5 mb-0.5 text-[10px] text-slate-500 font-medium">
                        <span>{isTeacher ? '👨‍🏫 Exam Invigilator / Teacher' : 'You'}</span>
                        <span>•</span>
                        <span>{msgTime}</span>
                      </div>

                      <div
                        className={`max-w-[85%] rounded-lg px-3 py-2 text-xs leading-relaxed shadow-2xs ${
                          isTeacher
                            ? 'bg-purple-900 text-purple-50 border border-purple-800 rounded-tl-none font-medium'
                            : 'bg-[#1b365d] text-white rounded-tr-none'
                        }`}
                      >
                        {msg.text}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={chatBottomRef} />
            </div>

            {/* Input Footer */}
            <form onSubmit={handleSendStudentChat} className="p-2.5 bg-white border-t border-slate-200 flex items-center gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Type message to teacher..."
                className="flex-1 bg-slate-100 border border-slate-300 rounded px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-600 focus:bg-white"
              />
              <button
                type="submit"
                disabled={!chatInput.trim()}
                className="bg-[#1b365d] hover:bg-blue-900 text-white font-bold px-3 py-1.5 rounded text-xs transition disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                Send
              </button>
            </form>
          </div>
        )}

        {/* Trigger Button */}
        <button
          onClick={() => {
            setIsChatOpen((prev) => !prev);
            setHasUnreadChat(false);
          }}
          className={`px-4 py-2.5 rounded-full shadow-lg font-bold text-xs flex items-center gap-2 transition transform active:scale-95 ${
            hasUnreadChat
              ? 'bg-amber-500 hover:bg-amber-600 text-slate-900 ring-4 ring-amber-300 animate-bounce'
              : 'bg-[#1b365d] hover:bg-blue-900 text-white'
          }`}
        >
          <MessageCircle className="w-4 h-4" />
          <span>Proctor Chat</span>
          {chatMessages.length > 0 && (
            <span className="bg-white/20 px-1.5 py-0.2 rounded-full text-[10px] font-mono">
              {chatMessages.length}
            </span>
          )}
          {hasUnreadChat && (
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-ping absolute -top-1 -right-1" />
          )}
        </button>
      </div>
    </div>
  );
};
