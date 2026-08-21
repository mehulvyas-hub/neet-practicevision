import React, { useState, useEffect, useRef } from 'react';
import { User, KeyRound, AlertCircle, ArrowRight, ShieldCheck, CheckCircle2, Clock, Sparkles, Camera, Video, VideoOff, Lock, ExternalLink, Play } from 'lucide-react';

interface StudentStartFormProps {
  onStartTest: (studentName: string, uniqueCode: string) => Promise<void>;
  isLoading: boolean;
  errorMessage: string | null;
  onOpenTeacherLogin: () => void;
}

export const StudentStartForm: React.FC<StudentStartFormProps> = ({
  onStartTest,
  isLoading,
  errorMessage,
  onOpenTeacherLogin,
}) => {
  const [studentName, setStudentName] = useState('');
  const [uniqueCode, setUniqueCode] = useState('');

  // Mandatory Camera Proctoring State
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraGranted, setCameraGranted] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isTestingCamera, setIsTestingCamera] = useState<boolean>(false);
  const [isIframe, setIsIframe] = useState<boolean>(false);
  const [allowNoCamera, setAllowNoCamera] = useState<boolean>(false);

  useEffect(() => {
    try {
      setIsIframe(window.self !== window.top);
    } catch {
      setIsIframe(true);
    }
  }, []);

  // Auto-fill Access Code if provided in URL (e.g. ?code=NEET-1234 or ?access_code=NEET-1234)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const codeFromUrl = params.get('code') || params.get('access_code');
    if (codeFromUrl) {
      setUniqueCode(codeFromUrl.toUpperCase());
    }
  }, []);

  // Clean up stream tracks on unmount
  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [stream]);

  // Keep video element srcObject updated
  useEffect(() => {
    if (cameraGranted && stream && videoRef.current) {
      videoRef.current.srcObject = stream;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraGranted, stream]);

  // Function to request and enable mandatory camera stream
  const enableCamera = async (): Promise<boolean> => {
    setIsTestingCamera(true);
    setCameraError(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraGranted(false);
      setCameraError('Camera API is restricted or not supported in this preview iframe. Open in a new tab or click "Continue without Camera".');
      setIsTestingCamera(false);
      return false;
    }

    try {
      let activeStream: MediaStream;
      try {
        activeStream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
          audio: false,
        });
      } catch (e) {
        // Fallback to basic video constraint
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
      setCameraGranted(true);
      setCameraError(null);
      setIsTestingCamera(false);
      return true;
    } catch (err: any) {
      console.warn('Camera access error:', err);
      setCameraGranted(false);
      setIsTestingCamera(false);

      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setCameraError(
          isIframe
            ? 'Camera is blocked because the app is running in an embedded preview frame. Open in a new tab for native camera access, or click "Continue in Preview Mode".'
            : 'Camera permission is blocked. Check the lock (🔒) icon in your browser URL bar to Allow camera, or continue below in preview mode.'
        );
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setCameraError('No camera/webcam hardware was detected on this device.');
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        setCameraError('Camera is already in use by another app or browser tab (e.g. Zoom, Google Meet, MS Teams). Please close them and retry.');
      } else {
        setCameraError(`Camera error (${err.name || 'Unavailable'}): Please ensure camera permissions are enabled in browser settings.`);
      }
      return false;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentName.trim() || !uniqueCode.trim()) return;

    if (!cameraGranted && !allowNoCamera) {
      const granted = await enableCamera();
      if (!granted) {
        // Allow student to see the continue option
        return;
      }
    }

    // Stop preview stream before unmounting so TestInterface can access camera cleanly without conflict
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
    }

    onStartTest(studentName.trim(), uniqueCode.trim().toUpperCase());
  };

  const openInNewTab = () => {
    try {
      window.open(window.location.href, '_blank');
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-950 py-10 px-4 sm:px-6 lg:px-8 flex flex-col items-center justify-center relative overflow-hidden">
      {/* Background glow accents */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 right-10 w-72 h-72 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-xl w-full space-y-6 relative z-10">
        {/* Header Title Card */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-900/40 border border-blue-700/50 text-blue-300 text-xs font-semibold tracking-wide">
            <Sparkles className="w-3.5 h-3.5 text-blue-400" />
            Official NEET Full Syllabus Practice Exam
          </div>
          <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
            Enter Test Details
          </h2>
          <p className="text-slate-400 text-sm max-w-md mx-auto leading-relaxed">
            Please enter your name and the <span className="text-blue-400 font-semibold">Access Code</span> issued by your teacher to begin the 180-question practice test.
          </p>
        </div>

        {/* NEET Pattern Key Facts Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="bg-slate-900/90 border border-slate-800 p-3 rounded-xl text-center">
            <div className="text-xl font-extrabold text-blue-400">180</div>
            <div className="text-[11px] text-slate-400 font-medium">Questions</div>
          </div>
          <div className="bg-slate-900/90 border border-slate-800 p-3 rounded-xl text-center">
            <div className="text-xl font-extrabold text-emerald-400">720</div>
            <div className="text-[11px] text-slate-400 font-medium">Max Marks</div>
          </div>
          <div className="bg-slate-900/90 border border-slate-800 p-3 rounded-xl text-center">
            <div className="text-xl font-extrabold text-amber-400">+4 / -1</div>
            <div className="text-[11px] text-slate-400 font-medium">Marking</div>
          </div>
          <div className="bg-slate-900/90 border border-slate-800 p-3 rounded-xl text-center">
            <div className="text-xl font-extrabold text-purple-400 flex items-center justify-center gap-1">
              <Clock className="w-4 h-4" /> 03:00:00
            </div>
            <div className="text-[11px] text-slate-400 font-medium">HH:MM:SS Timer</div>
          </div>
        </div>

        {/* Access Form Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-5">
          {errorMessage && (
            <div className="bg-red-950/80 border border-red-800 text-red-200 text-xs sm:text-sm p-4 rounded-xl flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <span className="font-bold block text-red-300">Access Denied</span>
                <p className="leading-relaxed">{errorMessage}</p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="student-name-input" className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <User className="w-4 h-4" />
                </div>
                <input
                  id="student-name-input"
                  type="text"
                  required
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="e.g. Rahul Sharma"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="unique-code-input" className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
                  Access Code
                </label>
                <span className="text-[11px] text-slate-500 font-mono">Single-Use Code</span>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <KeyRound className="w-4 h-4 text-blue-400" />
                </div>
                <input
                  id="unique-code-input"
                  type="text"
                  required
                  value={uniqueCode}
                  onChange={(e) => setUniqueCode(e.target.value)}
                  placeholder="e.g. NEET-GHOST-101"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-3 text-sm font-mono tracking-wider uppercase text-blue-300 placeholder-slate-600 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition"
                />
              </div>
            </div>

            {/* Mandatory Camera Proctoring Verification Section */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Camera className="w-4 h-4 text-rose-400" />
                  <span className="text-xs font-bold text-white uppercase tracking-wider">
                    Mandatory Camera Proctoring
                  </span>
                </div>
                {cameraGranted ? (
                  <span className="bg-emerald-950 text-emerald-300 border border-emerald-800 text-[10px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                    Camera Active & Verified
                  </span>
                ) : (
                  <span className="bg-rose-950 text-rose-300 border border-rose-800 text-[10px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1">
                    <Lock className="w-3 h-3 text-rose-400" />
                    Permission Required
                  </span>
                )}
              </div>

              {cameraError && (
                <p className="text-xs text-rose-300 bg-rose-950/60 p-2.5 rounded-lg border border-rose-800">
                  {cameraError}
                </p>
              )}

              <div className="relative aspect-video bg-slate-900 rounded-lg overflow-hidden border border-slate-800 flex items-center justify-center">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover -scale-x-100 ${cameraGranted ? 'block' : 'hidden'}`}
                />
                {!cameraGranted && (
                  <div className="text-center p-4 space-y-3">
                    <VideoOff className="w-8 h-8 text-slate-600 mx-auto" />
                    <p className="text-xs text-slate-400 max-w-xs mx-auto">
                      Continuous camera proctoring verifies student presence during the test.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={enableCamera}
                        disabled={isTestingCamera}
                        className="bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs px-4 py-2 rounded-lg transition shadow-lg shadow-rose-950/50 inline-flex items-center gap-2"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        {isTestingCamera ? 'Requesting...' : 'Allow Camera Access'}
                      </button>

                      {isIframe && (
                        <button
                          type="button"
                          onClick={openInNewTab}
                          className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-xs px-3.5 py-2 rounded-lg transition inline-flex items-center gap-1.5"
                          title="Open this application in a standalone browser tab"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-blue-400" />
                          <span>Open in New Tab</span>
                        </button>
                      )}
                    </div>

                    {cameraError && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => setAllowNoCamera(true)}
                          className="text-[11px] text-amber-400 hover:text-amber-300 underline font-medium inline-flex items-center gap-1"
                        >
                          <Play className="w-3 h-3" />
                          <span>Bypass & Continue in Practice / Preview Mode without camera</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {allowNoCamera && !cameraGranted && (
              <div className="bg-amber-950/70 border border-amber-800 text-amber-300 text-xs p-3 rounded-xl flex items-center justify-between gap-2">
                <span>⚠️ Practice Mode enabled: Camera proctoring will be skipped for this session.</span>
                <button
                  type="button"
                  onClick={() => setAllowNoCamera(false)}
                  className="text-[11px] underline text-slate-400 hover:text-white"
                >
                  Reset
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading || !studentName.trim() || !uniqueCode.trim()}
              className="w-full mt-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold py-3.5 px-6 rounded-xl shadow-lg shadow-blue-600/25 flex items-center justify-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Validating Code...</span>
                </>
              ) : (
                <>
                  <span>Start NEET Test Now</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Rules & Auto-sync Note */}
          <div className="pt-3 border-t border-slate-800/80 space-y-2 text-xs text-slate-400">
            <div className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong className="text-slate-200">One-Time Access Rule:</strong> Once you start or submit this test, your Access Code expires. If you exit or restart, you will require a new Access Code from your teacher.
              </span>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
              <span>
                <strong className="text-slate-200">Automatic Results Sync:</strong> Upon completion, your detailed score card is automatically uploaded to your teacher's dashboard.
              </span>
            </div>
          </div>
        </div>

        {/* Teacher Quick Helper */}
        <div className="text-center">
          <p className="text-xs text-slate-500">
            Are you a Teacher?{' '}
            <button
              onClick={onOpenTeacherLogin}
              className="text-purple-400 font-semibold hover:underline"
            >
              Login to Teacher Portal (Ghost)
            </button>{' '}
            to generate Access Codes and view student performance.
          </p>
        </div>
      </div>
    </div>
  );
};
