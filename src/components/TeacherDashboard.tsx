import React, { useState, useEffect } from 'react';
import { TestCode, StudentResult, SubjectType, LiveSessionData, TestFolder, UnitTest, Question } from '../types';
import {
  KeyRound,
  Users,
  Plus,
  Copy,
  Check,
  Shield,
  Search,
  RefreshCw,
  Award,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  Eye,
  X,
  BookOpen,
  Trash2,
  Share2,
  ExternalLink,
  FileDown,
  Radio,
  Activity,
  Clock,
  Compass,
  Camera,
  Video,
  VideoOff,
  ShieldAlert,
  ShieldCheck,
  MessageSquare,
  MessageCircle,
  Send,
  FolderKanban,
  FolderPlus,
  Folder,
  HelpCircle,
  CheckSquare,
  Square,
  Sparkles,
  Mail,
  QrCode,
  Printer,
  Smartphone,
  SendHorizontal,
  Zap,
} from 'lucide-react';
import { generateQuestionsPDF } from '../utils/pdfGenerator';
import { questionsData, allBuiltInQuestions } from '../data/questions';

interface TeacherDashboardProps {
  teacherToken: string;
  onLogout: () => void;
}

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({ teacherToken, onLogout }) => {
  const [activeTab, setActiveTab] = useState<'folders' | 'live' | 'codes' | 'results'>('folders');
  const [codes, setCodes] = useState<TestCode[]>([]);
  const [results, setResults] = useState<StudentResult[]>([]);
  const [liveSessions, setLiveSessions] = useState<LiveSessionData[]>([]);
  const [selectedLiveSession, setSelectedLiveSession] = useState<LiveSessionData | null>(null);
  const [inspectQuestionIdx, setInspectQuestionIdx] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState<string | null>(null);
  const [teacherChatInput, setTeacherChatInput] = useState<string>('');
  const teacherChatBottomRef = React.useRef<HTMLDivElement>(null);

  // Folder & Unit Test States
  const [folders, setFolders] = useState<TestFolder[]>([]);
  const [unitTests, setUnitTests] = useState<UnitTest[]>([]);
  const [selectedUnitTestForCode, setSelectedUnitTestForCode] = useState<string>('');

  // Modals State
  const [isNewFolderModalOpen, setIsNewFolderModalOpen] = useState<boolean>(false);
  const [newFolderName, setNewFolderName] = useState<string>('');
  const [newFolderDesc, setNewFolderDesc] = useState<string>('');

  const [isNewUnitTestModalOpen, setIsNewUnitTestModalOpen] = useState<boolean>(false);
  const [selectedFolderForUnitTest, setSelectedFolderForUnitTest] = useState<string>('');
  const [newUnitTestName, setNewUnitTestName] = useState<string>('');
  const [newUnitTestSubject, setNewUnitTestSubject] = useState<SubjectType | 'Full Mock'>('Physics');
  const [newUnitTestTimeLimit, setNewUnitTestTimeLimit] = useState<number>(30);
  const [newUnitTestDesc, setNewUnitTestDesc] = useState<string>('');
  const [newUnitTestQuestionIds, setNewUnitTestQuestionIds] = useState<number[]>([]);
  const [questionSearch, setQuestionSearch] = useState<string>('');
  const [questionSubjectFilter, setQuestionSubjectFilter] = useState<string>('All');

  const [universalShareTarget, setUniversalShareTarget] = useState<{
    testTitle: string;
    subject: string;
    timeLimitMinutes: number;
    totalQuestions?: number;
    unitTestId?: string;
    existingCode?: string;
    studentName?: string;
  } | null>(null);
  const [shareStudentName, setShareStudentName] = useState<string>('');
  const [shareCustomPrefix, setShareCustomPrefix] = useState<string>('NEET');
  const [generatedShareCode, setGeneratedShareCode] = useState<TestCode | null>(null);
  const [isGeneratingShare, setIsGeneratingShare] = useState<boolean>(false);
  const [showQrCode, setShowQrCode] = useState<boolean>(false);
  const [showPrintSlip, setShowPrintSlip] = useState<boolean>(false);

  const [previewUnitTest, setPreviewUnitTest] = useState<UnitTest | null>(null);
  const [allQuestionsBank, setAllQuestionsBank] = useState<Question[]>(allBuiltInQuestions);

  // In-App Deletion and Toast states (replaces blocked browser alerts/confirms)
  const [deletingFolder, setDeletingFolder] = useState<TestFolder | null>(null);
  const [deletingUnitTest, setDeletingUnitTest] = useState<UnitTest | null>(null);
  const [isDeletingLoading, setIsDeletingLoading] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToastMessage({ type, text });
    setTimeout(() => {
      setToastMessage((cur) => (cur?.text === text ? null : cur));
    }, 4000);
  };

  // PDF / Document AI Test Creator States
  const [isPdfModalOpen, setIsPdfModalOpen] = useState<boolean>(false);
  const [pdfInputMode, setPdfInputMode] = useState<'upload' | 'text'>('upload');
  const [pdfTextContent, setPdfTextContent] = useState<string>('');
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfBase64, setPdfBase64] = useState<string>('');
  const [targetFolderForPdf, setTargetFolderForPdf] = useState<string>('');
  const [isParsingPdf, setIsParsingPdf] = useState<boolean>(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [parsedTestData, setParsedTestData] = useState<{
    testTitle: string;
    subject: SubjectType | 'Full Mock';
    timeLimitMinutes: number;
    questions: Array<{ q: string; opts: string[]; ans: number; subject: string }>;
  } | null>(null);
  const [selectedPdfQuestions, setSelectedPdfQuestions] = useState<boolean[]>([]);
  const [isSavingPdfTest, setIsSavingPdfTest] = useState<boolean>(false);

  // File Upload Handler for PDF/TXT
  const handlePdfFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfFile(file);
    setParseError(null);

    const reader = new FileReader();
    if (file.type === 'application/pdf' || file.name.endsWith('.pdf')) {
      reader.readAsDataURL(file);
      reader.onload = () => {
        setPdfBase64(reader.result as string);
      };
    } else {
      reader.readAsText(file);
      reader.onload = () => {
        setPdfTextContent(reader.result as string);
        setPdfBase64('');
      };
    }
  };

  // Trigger Gemini AI PDF Parse
  const handleParsePdf = async () => {
    if (!pdfTextContent.trim() && !pdfBase64) {
      setParseError('Please upload a PDF file or paste text content first.');
      return;
    }

    setIsParsingPdf(true);
    setParseError(null);

    try {
      const res = await fetch('/api/teacher/parse-pdf-test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-teacher-token': activeToken,
        },
        body: JSON.stringify({
          textContent: pdfTextContent,
          pdfBase64,
          fileName: pdfFile?.name,
        }),
      });

      const data = await res.json();
      if (data.success && data.result) {
        const result = data.result;
        const validQs = Array.isArray(result.questions) ? result.questions : [];
        setParsedTestData({
          testTitle: result.testTitle || (pdfFile ? pdfFile.name.replace(/\.[^/.]+$/, '') : 'PDF Exam Practice Test'),
          subject: (result.subject as any) || 'Physics',
          timeLimitMinutes: result.timeLimitMinutes || 30,
          questions: validQs,
        });
        setSelectedPdfQuestions(validQs.map(() => true));
      } else {
        setParseError(data.error || 'Could not parse questions from document.');
      }
    } catch (err: any) {
      console.error('Error parsing PDF:', err);
      setParseError('Failed to parse document. Please ensure file contains clear MCQs.');
    } finally {
      setIsParsingPdf(false);
    }
  };

  // Save Extracted PDF Test to Test Library
  const handleSavePdfTestToLibrary = async () => {
    if (!parsedTestData || parsedTestData.questions.length === 0) return;

    let folderIdToUse = targetFolderForPdf || folders[0]?.id;

    // If no folder exists yet, automatically create an 'Imported Tests' folder
    if (!folderIdToUse) {
      try {
        const createFolderRes = await fetch('/api/teacher/folders/create', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-teacher-token': activeToken,
          },
          body: JSON.stringify({
            name: 'Imported Tests Library',
            description: 'Folder for tests imported from PDF / Question Papers',
          }),
        });
        const folderData = await createFolderRes.json();
        if (folderData.success && folderData.folder) {
          folderIdToUse = folderData.folder.id;
        }
      } catch (e) {
        console.error('Failed to auto-create folder for PDF test:', e);
      }
    }

    if (!folderIdToUse) {
      showToast('Please create a folder in Test Library first.', 'error');
      return;
    }

    const filteredQuestions = parsedTestData.questions.filter((_, idx) => selectedPdfQuestions[idx]);
    if (filteredQuestions.length === 0) {
      showToast('Please select at least 1 question to include in test.', 'error');
      return;
    }

    setIsSavingPdfTest(true);

    try {
      const res = await fetch('/api/teacher/unit-tests/create-from-pdf', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-teacher-token': activeToken,
        },
        body: JSON.stringify({
          folderId: folderIdToUse,
          unitName: parsedTestData.testTitle,
          subject: parsedTestData.subject,
          timeLimitMinutes: parsedTestData.timeLimitMinutes,
          description: `Imported with ${filteredQuestions.length} Qs from PDF / Document`,
          questions: filteredQuestions,
        }),
      });

      const data = await res.json();
      if (data.success) {
        await fetchFolders(); // reload folders and unit tests
        await fetchQuestionBank();
        setIsPdfModalOpen(false);
        setParsedTestData(null);
        setPdfFile(null);
        setPdfTextContent('');
        setPdfBase64('');
        showToast(`Saved test "${parsedTestData.testTitle}" with ${filteredQuestions.length} questions!`, 'success');
        if (data.unitTest) {
          openUniversalShare({
            testTitle: data.unitTest.unitName,
            subject: data.unitTest.subject,
            timeLimitMinutes: data.unitTest.timeLimitMinutes,
            totalQuestions: data.unitTest.totalQuestions,
            unitTestId: data.unitTest.id,
          });
        }
      } else {
        showToast(data.error || 'Failed to save test.', 'error');
      }
    } catch (err) {
      console.error('Save PDF test error:', err);
      showToast('An error occurred while saving test.', 'error');
    } finally {
      setIsSavingPdfTest(false);
    }
  };

  const fetchQuestionBank = async () => {
    try {
      const res = await fetch('/api/questions/bank');
      if (res.ok) {
        const data = await res.json();
        if (data.questions) {
          setAllQuestionsBank(data.questions);
        }
      }
    } catch (err) {
      console.error('Failed to fetch question bank:', err);
    }
  };

  useEffect(() => {
    if (selectedLiveSession && selectedLiveSession.chatMessages) {
      teacherChatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [selectedLiveSession?.chatMessages?.length]);

  const handleSendTeacherChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacherChatInput.trim() || !selectedLiveSession) return;
    const text = teacherChatInput.trim();
    setTeacherChatInput('');

    try {
      const res = await fetch('/api/chat/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-teacher-token': teacherToken,
        },
        body: JSON.stringify({
          code: selectedLiveSession.code,
          sender: 'teacher',
          senderName: 'Exam Invigilator / Teacher',
          text,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.chatMessages)) {
          setSelectedLiveSession((prev) =>
            prev ? { ...prev, chatMessages: data.chatMessages } : null
          );
        }
      }
    } catch (err) {
      console.error('Error sending teacher chat message:', err);
    }
  };

  const activeToken = teacherToken || sessionStorage.getItem('teacher_token') || 'ghost-teacher-auth-secret-session-998877';

  const testBaseUrl = typeof window !== 'undefined' 
    ? window.location.origin 
    : 'https://ais-dev-nkyly63hnq5gu7dk3oadyi-970758329801.asia-southeast1.run.app';

  const handleCopyTestLink = (code?: string) => {
    const link = code ? `${testBaseUrl}?code=${code}` : testBaseUrl;
    navigator.clipboard.writeText(link);
    setCopiedLink(code || 'general');
    setTimeout(() => setCopiedLink(null), 2500);
  };

  const formatTime = (totalSecs: number) => {
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  };

  // Code Generation Form State
  const [genCount, setGenCount] = useState<number>(1);
  const [customPrefix, setCustomPrefix] = useState<string>('NEET');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [genSuccessMsg, setGenSuccessMsg] = useState<string | null>(null);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Result Detail Modal
  const [selectedResult, setSelectedResult] = useState<StudentResult | null>(null);

  // Fetch folders and unit tests
  const fetchFolders = async () => {
    try {
      const res = await fetch('/api/teacher/folders', {
        headers: { 'x-teacher-token': activeToken },
      });
      if (res.ok) {
        const data = await res.json();
        setFolders(data.folders || []);
        setUnitTests(data.unitTests || []);
      }
    } catch (err) {
      console.error('Failed to fetch folders:', err);
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    try {
      const res = await fetch('/api/teacher/folders/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-teacher-token': activeToken,
        },
        body: JSON.stringify({ name: newFolderName, description: newFolderDesc }),
      });
      if (res.ok) {
        setNewFolderName('');
        setNewFolderDesc('');
        setIsNewFolderModalOpen(false);
        fetchFolders();
      }
    } catch (err) {
      console.error('Error creating folder:', err);
    }
  };

  const handleDeleteFolder = (folder: TestFolder) => {
    setDeletingFolder(folder);
  };

  const handleConfirmDeleteFolder = async () => {
    if (!deletingFolder) return;
    setIsDeletingLoading(true);
    try {
      const res = await fetch('/api/teacher/folders/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-teacher-token': activeToken,
        },
        body: JSON.stringify({ folderId: deletingFolder.id }),
      });
      if (res.ok) {
        showToast(`Folder "${deletingFolder.name}" and its unit tests were deleted.`, 'success');
        setDeletingFolder(null);
        await fetchFolders();
      } else {
        const data = await res.json();
        showToast(data.error || 'Failed to delete folder.', 'error');
      }
    } catch (err) {
      console.error('Error deleting folder:', err);
      showToast('Network error while deleting folder.', 'error');
    } finally {
      setIsDeletingLoading(false);
    }
  };

  const handleCreateUnitTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUnitTestName.trim() || !selectedFolderForUnitTest) return;

    let qIds = newUnitTestQuestionIds;
    if (qIds.length === 0) {
      if (newUnitTestSubject === 'Full Mock') {
        qIds = questionsData.map((q) => q.id);
      } else {
        qIds = questionsData.filter((q) => q.subject === newUnitTestSubject).map((q) => q.id).slice(0, 15);
      }
    }

    try {
      const res = await fetch('/api/teacher/unit-tests/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-teacher-token': activeToken,
        },
        body: JSON.stringify({
          folderId: selectedFolderForUnitTest,
          unitName: newUnitTestName,
          subject: newUnitTestSubject,
          timeLimitMinutes: newUnitTestTimeLimit,
          questionIds: qIds,
          description: newUnitTestDesc,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setIsNewUnitTestModalOpen(false);
        showToast(`Unit test "${newUnitTestName}" created successfully!`, 'success');
        await fetchFolders();
        if (data.unitTest) {
          openUniversalShare({
            testTitle: data.unitTest.unitName,
            subject: data.unitTest.subject,
            timeLimitMinutes: data.unitTest.timeLimitMinutes,
            totalQuestions: data.unitTest.totalQuestions,
            unitTestId: data.unitTest.id,
          });
        }
      }
    } catch (err) {
      console.error('Error creating unit test:', err);
      showToast('Failed to create unit test.', 'error');
    }
  };

  const handleDeleteUnitTest = (unitTest: UnitTest) => {
    setDeletingUnitTest(unitTest);
  };

  const handleConfirmDeleteUnitTest = async () => {
    if (!deletingUnitTest) return;
    setIsDeletingLoading(true);
    try {
      const res = await fetch('/api/teacher/unit-tests/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-teacher-token': activeToken,
        },
        body: JSON.stringify({ unitTestId: deletingUnitTest.id }),
      });
      if (res.ok) {
        showToast(`Unit test "${deletingUnitTest.unitName}" deleted.`, 'success');
        setDeletingUnitTest(null);
        await fetchFolders();
      } else {
        const data = await res.json();
        showToast(data.error || 'Failed to delete unit test.', 'error');
      }
    } catch (err) {
      console.error('Error deleting unit test:', err);
      showToast('Network error while deleting unit test.', 'error');
    } finally {
      setIsDeletingLoading(false);
    }
  };

  // Open Universal Share Dialog for any test / code / mock
  const openUniversalShare = (target: {
    testTitle: string;
    subject: string;
    timeLimitMinutes: number;
    totalQuestions?: number;
    unitTestId?: string;
    existingCode?: string;
    studentName?: string;
  }) => {
    setUniversalShareTarget(target);
    setShareStudentName(target.studentName || '');
    const prefix =
      target.subject === 'Physics'
        ? 'PHY'
        : target.subject === 'Chemistry'
        ? 'CHEM'
        : target.subject === 'Botany'
        ? 'BOT'
        : target.subject === 'Zoology'
        ? 'ZOO'
        : target.subject === 'Full Mock'
        ? 'MOCK'
        : 'NEET';
    setShareCustomPrefix(prefix);
    setShowQrCode(false);
    setShowPrintSlip(false);

    if (target.existingCode) {
      const existing = codes.find((c) => c.code === target.existingCode);
      setGeneratedShareCode(
        existing || {
          code: target.existingCode,
          createdAt: new Date().toISOString(),
          status: 'active',
          unitTestTitle: target.testTitle,
          assignedStudentName: target.studentName,
        }
      );
    } else {
      setGeneratedShareCode(null);
    }
  };

  const handleGenerateShareCodeForTarget = async () => {
    if (!universalShareTarget) return;
    setIsGeneratingShare(true);
    try {
      const res = await fetch('/api/teacher/codes/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-teacher-token': activeToken,
        },
        body: JSON.stringify({
          count: 1,
          customPrefix: shareCustomPrefix || 'NEET',
          unitTestId: universalShareTarget.unitTestId,
          assignedStudentName: shareStudentName.trim() || undefined,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.codes && data.codes.length > 0) {
          const newCode = data.codes[0];
          setGeneratedShareCode(newCode);
          showToast(`Generated Access Code: ${newCode.code}`, 'success');
          fetchData();
        }
      } else {
        const errData = await res.json();
        showToast(errData.error || 'Failed to generate access code.', 'error');
      }
    } catch (err) {
      console.error('Error generating share code:', err);
      showToast('Network error while generating share code.', 'error');
    } finally {
      setIsGeneratingShare(false);
    }
  };

  const handlePrintSlip = () => {
    if (!universalShareTarget || !generatedShareCode) return;
    const directUrl = `${window.location.origin}/?code=${generatedShareCode.code}`;
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(directUrl)}`;
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>Student Exam Admission Pass - ${universalShareTarget.testTitle}</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 40px; color: #0f172a; background: #fff; }
            .card { border: 2px solid #0f172a; border-radius: 16px; padding: 24px; max-width: 580px; margin: 0 auto; }
            .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #e2e8f0; padding-bottom: 16px; margin-bottom: 20px; }
            .title { font-size: 20px; font-weight: 900; color: #0f172a; margin: 0; }
            .badge { background: #0f172a; color: #fff; padding: 4px 12px; border-radius: 999px; font-size: 12px; font-weight: bold; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 20px; font-size: 14px; }
            .item strong { color: #64748b; display: block; font-size: 11px; text-transform: uppercase; margin-bottom: 2px; }
            .item span { font-weight: 700; color: #0f172a; }
            .code-box { background: #f1f5f9; border: 2px dashed #94a3b8; border-radius: 12px; padding: 16px; text-align: center; margin: 20px 0; }
            .code-label { font-size: 11px; font-weight: 800; color: #475569; text-transform: uppercase; letter-spacing: 1px; }
            .code { font-size: 32px; font-family: monospace; font-weight: 900; letter-spacing: 4px; color: #2563eb; margin-top: 4px; }
            .qr-wrap { text-align: center; margin-top: 20px; border-top: 1px solid #e2e8f0; padding-top: 20px; }
            .qr-img { width: 150px; height: 150px; }
            .link-text { font-size: 11px; color: #64748b; word-break: break-all; margin-top: 6px; }
            .rules { font-size: 12px; color: #475569; margin-top: 20px; line-height: 1.5; background: #f8fafc; padding: 14px; border-radius: 10px; border: 1px solid #e2e8f0; }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="header">
              <div>
                <div class="title">NEET Practice Examination</div>
                <div style="font-size: 13px; color: #64748b; margin-top: 3px;">Student Test Entry Pass</div>
              </div>
              <div class="badge">${universalShareTarget.subject}</div>
            </div>

            <div class="grid">
              <div class="item">
                <strong>Test Name</strong>
                <span>${universalShareTarget.testTitle}</span>
              </div>
              <div class="item">
                <strong>Assigned Student</strong>
                <span>${shareStudentName || 'Registered Student'}</span>
              </div>
              <div class="item">
                <strong>Time Limit</strong>
                <span>${universalShareTarget.timeLimitMinutes} Minutes</span>
              </div>
              <div class="item">
                <strong>Total Questions</strong>
                <span>${universalShareTarget.totalQuestions || 180} Questions</span>
              </div>
            </div>

            <div class="code-box">
              <div class="code-label">Student Access Code</div>
              <div class="code">${generatedShareCode.code}</div>
            </div>

            <div class="qr-wrap">
              <img class="qr-img" src="${qrUrl}" alt="QR Code" />
              <div style="font-size: 12px; font-weight: bold; margin-top: 6px;">Scan with Camera to Start Exam</div>
              <div class="link-text">${directUrl}</div>
            </div>

            <div class="rules">
              <strong>Instructions for Student:</strong><br/>
              1. Open the test link on your browser or scan the QR Code using your phone camera.<br/>
              2. Camera proctoring will be active during the session.<br/>
              3. Do not switch tabs or exit fullscreen mode.
            </div>
          </div>
          <script>
            window.onload = function() { window.print(); }
          </script>
        </body>
        </html>
      `);
      printWindow.document.close();
    }
  };

  // Fetch codes, results & folders
  const fetchData = async () => {
    setIsLoading(true);
    try {
      const headers = { 'x-teacher-token': activeToken };

      const [codesRes, resultsRes] = await Promise.all([
        fetch('/api/teacher/codes', { headers }),
        fetch('/api/teacher/results', { headers }),
      ]);

      if (codesRes.ok) {
        const cData = await codesRes.json();
        setCodes(cData.codes || []);
      }

      if (resultsRes.ok) {
        const rData = await resultsRes.json();
        setResults(rData.results || []);
      }

      fetchFolders();
    } catch (err) {
      console.error('Failed to fetch teacher dashboard data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch Live Sessions
  const fetchLiveSessions = async () => {
    try {
      const res = await fetch('/api/teacher/live-sessions', {
        headers: { 'x-teacher-token': activeToken },
      });
      if (res.ok) {
        const data = await res.json();
        const list: LiveSessionData[] = data.liveSessions || [];
        setLiveSessions(list);

        if (selectedLiveSession) {
          const updated = list.find((s) => s.code === selectedLiveSession.code);
          if (updated) setSelectedLiveSession(updated);
        }
      }
    } catch (err) {
      console.error('Failed to fetch live sessions:', err);
    }
  };

  useEffect(() => {
    fetchData();
    fetchLiveSessions();

    const liveInterval = setInterval(fetchLiveSessions, 2000);
    const dashInterval = setInterval(fetchData, 8000);

    // Real-time high-FPS Live SSE Camera Stream Receiver (~12-15 FPS, lag-free video)
    const token = activeToken || sessionStorage.getItem('teacher_token') || 'ghost-teacher-auth-secret-session-998877';
    const sseUrl = `/api/teacher/camera-feed?token=${encodeURIComponent(token)}`;
    const eventSource = new EventSource(sseUrl);

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data && data.code && data.cameraFrame) {
          setLiveSessions((prev) =>
            prev.map((s) =>
              s.code === data.code
                ? { ...s, cameraFrame: data.cameraFrame, cameraActive: data.cameraActive ?? true }
                : s
            )
          );
          setSelectedLiveSession((prev) =>
            prev && prev.code === data.code
              ? { ...prev, cameraFrame: data.cameraFrame, cameraActive: data.cameraActive ?? true }
              : prev
          );
        }
      } catch (err) {
        // silent parse error
      }
    };

    return () => {
      clearInterval(liveInterval);
      clearInterval(dashInterval);
      eventSource.close();
    };
  }, [activeToken]);

  // Generate Unique Codes
  const handleGenerateCodes = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsGenerating(true);
    setGenSuccessMsg(null);

    try {
      const res = await fetch('/api/teacher/codes/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-teacher-token': activeToken,
        },
        body: JSON.stringify({
          count: genCount,
          customPrefix: customPrefix.trim() || 'NEET',
          unitTestId: selectedUnitTestForCode || undefined,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setGenSuccessMsg(`Successfully created ${data.codes.length} new Access Code(s)!`);
        fetchData();
      }
    } catch (err) {
      console.error('Error generating codes:', err);
    } finally {
      setIsGenerating(false);
    }
  };

  // Revoke code
  const handleRevokeCode = async (codeStr: string) => {
    // Optimistic UI update
    setCodes((prev) =>
      prev.map((c) => (c.code === codeStr ? { ...c, status: 'revoked' as const } : c))
    );
    try {
      const res = await fetch('/api/teacher/codes/revoke', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-teacher-token': activeToken,
        },
        body: JSON.stringify({ code: codeStr }),
      });
      fetchData();
      fetchLiveSessions();
    } catch (err) {
      console.error('Error revoking code:', err);
    }
  };

  // Delete code permanently
  const handleDeleteCode = async (codeStr: string) => {
    // Optimistic UI update
    setCodes((prev) => prev.filter((c) => c.code !== codeStr));
    setLiveSessions((prev) => prev.filter((s) => s.code !== codeStr));
    try {
      const res = await fetch('/api/teacher/codes/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-teacher-token': activeToken,
        },
        body: JSON.stringify({ code: codeStr }),
      });
      fetchData();
      fetchLiveSessions();
    } catch (err) {
      console.error('Error deleting code:', err);
    }
  };

  // Reactivate code
  const handleReactivateCode = async (codeStr: string) => {
    // Optimistic UI update
    setCodes((prev) =>
      prev.map((c) => (c.code === codeStr ? { ...c, status: 'active' as const } : c))
    );
    try {
      const res = await fetch('/api/teacher/codes/reactivate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-teacher-token': activeToken,
        },
        body: JSON.stringify({ code: codeStr }),
      });
      fetchData();
      fetchLiveSessions();
    } catch (err) {
      console.error('Error reactivating code:', err);
    }
  };

  // Copy code to clipboard
  const handleCopyCode = (codeStr: string) => {
    navigator.clipboard.writeText(codeStr);
    setCopiedCode(codeStr);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  // Filtered Codes
  const filteredCodes = codes.filter(
    (c) =>
      c.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.assignedStudentName || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Filtered Results
  const filteredResults = results.filter(
    (r) =>
      r.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.code.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Filtered Live Sessions
  const filteredLiveSessions = liveSessions.filter(
    (s) =>
      s.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.code.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const activeLiveCount = liveSessions.filter((s) => s.status === 'active').length;
  const idleLiveCount = liveSessions.filter((s) => s.status === 'idle').length;
  const submittedLiveCount = liveSessions.filter((s) => s.status === 'submitted').length;

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-950 text-slate-100 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Top Header Banner */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center text-white shadow-xl shadow-purple-600/30">
              <Shield className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-2xl font-black text-white">Teacher Command Center</h2>
                <span className="bg-purple-950 text-purple-300 border border-purple-800 text-xs px-2.5 py-0.5 rounded-full font-bold">
                  Ghost
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Monitor student test performance live in real time & manage Access Codes.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={generateQuestionsPDF}
              className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl border border-emerald-500 transition shadow-lg shadow-emerald-950/40 flex items-center gap-2"
              title="Download full 180 questions with answer key in PDF format"
            >
              <FileDown className="w-4 h-4" />
              Download Questions PDF
            </button>
            <button
              onClick={() => {
                fetchData();
                fetchLiveSessions();
              }}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold px-4 py-2.5 rounded-xl border border-slate-700 transition flex items-center gap-2"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              onClick={onLogout}
              className="bg-red-950/80 hover:bg-red-900 text-red-300 border border-red-800 text-xs font-semibold px-4 py-2.5 rounded-xl transition"
            >
              Logout Session
            </button>
          </div>
        </div>

        {/* Shareable Student Test Link Banner */}
        <div className="bg-gradient-to-r from-blue-950/80 via-slate-900 to-purple-950/80 border border-blue-500/30 rounded-2xl p-5 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Share2 className="w-5 h-5 text-blue-400" />
              <h3 className="font-extrabold text-sm sm:text-base text-white">Direct Student Test Link</h3>
              <span className="bg-emerald-950 text-emerald-300 border border-emerald-800 text-[10px] px-2 py-0.5 rounded font-bold">
                Student Portal URL
              </span>
            </div>
            <p className="text-xs text-slate-300 font-mono break-all">{testBaseUrl}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => handleCopyTestLink()}
              className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition shadow-lg shadow-blue-950/50 flex items-center gap-2"
            >
              {copiedLink === 'general' ? (
                <>
                  <Check className="w-4 h-4 text-emerald-300" />
                  <span>Link Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copy Direct Test Link</span>
                </>
              )}
            </button>

            <a
              href={testBaseUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs px-3.5 py-2.5 rounded-xl border border-slate-700 transition flex items-center gap-1.5"
              title="Open student test screen in new tab"
            >
              <ExternalLink className="w-4 h-4 text-slate-300" />
              <span>Open Link</span>
            </a>
          </div>
        </div>

        {/* Tab Navigation & Search */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2 bg-slate-900 p-1.5 rounded-2xl border border-slate-800 w-fit flex-wrap">
            <button
              onClick={() => setActiveTab('folders')}
              className={`px-5 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
                activeTab === 'folders'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <FolderKanban className="w-4 h-4 text-blue-300" />
              <span>📚 Test Library & Folders ({unitTests.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('live')}
              className={`px-5 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 relative ${
                activeTab === 'live'
                  ? 'bg-rose-600 text-white shadow-md shadow-rose-600/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Radio className="w-4 h-4 text-rose-300 animate-pulse" />
              <span>Live Monitor ({activeLiveCount})</span>
              {activeLiveCount > 0 && (
                <span className="w-2.5 h-2.5 rounded-full bg-rose-400 animate-ping absolute -top-1 -right-1" />
              )}
            </button>

            <button
              onClick={() => setActiveTab('codes')}
              className={`px-5 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
                activeTab === 'codes'
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <KeyRound className="w-4 h-4" />
              <span>Access Codes ({codes.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('results')}
              className={`px-5 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 relative ${
                activeTab === 'results'
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Student Performance ({results.length})</span>
            </button>
          </div>

          <div className="relative max-w-xs w-full">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search access code or student..."
              className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500 transition"
            />
          </div>
        </div>

        {/* TAB: TEST FOLDERS & UNIT TESTS */}
        {activeTab === 'folders' && (
          <div className="space-y-8">
            {/* Folder Header Bar */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl">
              <div>
                <h3 className="text-xl font-black text-white flex items-center gap-2">
                  <FolderKanban className="w-6 h-6 text-blue-400" />
                  <span>📚 Test Library (Folders & Unit Mocks)</span>
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Create and organize tests in your Test Library. Send any test directly to students via link, WhatsApp, or access code.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  onClick={() => {
                    openUniversalShare({
                      testTitle: 'NEET Full Mock Examination (All 4 Subjects)',
                      subject: 'Full Mock',
                      timeLimitMinutes: 180,
                      totalQuestions: questionsData.length,
                    });
                  }}
                  className="bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition shadow-lg shadow-purple-950/40 flex items-center gap-2 border border-purple-500/30"
                >
                  <SendHorizontal className="w-4 h-4 text-purple-200" />
                  <span>🚀 Share Full Mock (180 Qs)</span>
                </button>
                <button
                  onClick={() => {
                    setIsPdfModalOpen(true);
                    setTargetFolderForPdf(folders[0]?.id || '');
                  }}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition shadow-lg shadow-emerald-950/40 flex items-center gap-2 border border-emerald-500/30"
                >
                  <Sparkles className="w-4 h-4 text-emerald-200" />
                  <span>📄 Create from PDF / AI</span>
                </button>
                <button
                  onClick={() => setIsNewFolderModalOpen(true)}
                  className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition shadow-lg shadow-blue-950/40 flex items-center gap-2"
                >
                  <FolderPlus className="w-4 h-4" />
                  <span>+ New Folder</span>
                </button>
              </div>
            </div>

            {/* Folders List Grid */}
            {folders.length === 0 ? (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center">
                <Folder className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                <h4 className="text-base font-bold text-white">No Test Folders Found</h4>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  Create your first test folder to start organizing unit-wise practice tests.
                </p>
                <button
                  onClick={() => setIsNewFolderModalOpen(true)}
                  className="mt-4 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs px-4 py-2 rounded-xl"
                >
                  + Create First Folder
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                {folders.map((folder) => {
                  const testsInFolder = unitTests.filter((ut) => ut.folderId === folder.id);

                  return (
                    <div
                      key={folder.id}
                      className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-6 shadow-xl transition hover:border-slate-700"
                    >
                      {/* Folder Title Bar */}
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
                        <div className="flex items-start gap-3">
                          <div className="w-12 h-12 rounded-2xl bg-blue-950 border border-blue-800 text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
                            <Folder className="w-6 h-6" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-lg font-bold text-white">{folder.name}</h4>
                              <span className="bg-blue-950 text-blue-300 border border-blue-800 text-[10px] px-2.5 py-0.5 rounded-full font-bold">
                                {testsInFolder.length} Unit Tests
                              </span>
                            </div>
                            {folder.description && (
                              <p className="text-xs text-slate-400 mt-1">{folder.description}</p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            onClick={() => {
                              setTargetFolderForPdf(folder.id);
                              setIsPdfModalOpen(true);
                            }}
                            className="bg-emerald-950 hover:bg-emerald-900 text-emerald-300 text-xs font-bold px-3 py-2 rounded-xl border border-emerald-800 transition flex items-center gap-1.5"
                            title="Upload PDF question paper directly to this folder"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Import PDF</span>
                          </button>

                          <button
                            onClick={() => {
                              setSelectedFolderForUnitTest(folder.id);
                              setNewUnitTestName('');
                              setNewUnitTestSubject('Physics');
                              setNewUnitTestTimeLimit(30);
                              setNewUnitTestDesc('');
                              setNewUnitTestQuestionIds([]);
                              setIsNewUnitTestModalOpen(true);
                            }}
                            className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-3.5 py-2 rounded-xl border border-blue-500 transition shadow-md flex items-center gap-1.5"
                          >
                            <Plus className="w-4 h-4" />
                            <span>Add Unit Test</span>
                          </button>

                          <button
                            onClick={() => handleDeleteFolder(folder)}
                            className="bg-slate-800 hover:bg-red-950 hover:text-red-300 text-slate-400 p-2 rounded-xl border border-slate-700 transition"
                            title="Delete this folder"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Unit Tests List Cards */}
                      {testsInFolder.length === 0 ? (
                        <div className="bg-slate-950/60 border border-dashed border-slate-800 rounded-2xl p-6 text-center">
                          <p className="text-xs text-slate-400">
                            No unit tests created in this folder yet. Click <strong>"Add Unit Test"</strong> above to create one.
                          </p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {testsInFolder.map((ut) => (
                            <div
                              key={ut.id}
                              className="bg-slate-950 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-4 hover:border-slate-700 transition shadow-lg relative"
                            >
                              <div className="space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    className={`text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border ${
                                      ut.subject === 'Physics'
                                        ? 'bg-blue-950 text-blue-300 border-blue-800'
                                        : ut.subject === 'Chemistry'
                                        ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                                        : ut.subject === 'Botany'
                                        ? 'bg-purple-950 text-purple-300 border-purple-800'
                                        : ut.subject === 'Zoology'
                                        ? 'bg-amber-950 text-amber-300 border-amber-800'
                                        : 'bg-indigo-950 text-indigo-300 border-indigo-800'
                                    }`}
                                  >
                                    {ut.subject}
                                  </span>

                                  <div className="flex items-center gap-1">
                                    <button
                                      onClick={() => {
                                        const matchingQs = allQuestionsBank.filter((q) => ut.questionIds.includes(q.id));
                                        generateQuestionsPDF(
                                          matchingQs.length > 0 ? matchingQs : undefined,
                                          ut.unitName,
                                          `${ut.unitName.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`
                                        );
                                      }}
                                      className="p-1.5 text-slate-400 hover:text-emerald-300 transition rounded"
                                      title="Download Question Paper PDF"
                                    >
                                      <FileDown className="w-4 h-4" />
                                    </button>
                                    <button
                                      onClick={() => setPreviewUnitTest(ut)}
                                      className="p-1.5 text-slate-400 hover:text-blue-300 transition rounded"
                                      title="Preview Test Questions"
                                    >
                                      <Eye className="w-4 h-4" />
                                    </button>
                                    <button
                                      onClick={() => handleDeleteUnitTest(ut)}
                                      className="p-1.5 text-slate-400 hover:text-red-400 transition rounded"
                                      title="Delete Unit Test"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>

                                <h5 className="font-extrabold text-sm text-white line-clamp-2 leading-snug">
                                  {ut.unitName}
                                </h5>

                                {ut.description && (
                                  <p className="text-xs text-slate-400 line-clamp-2">{ut.description}</p>
                                )}

                                <div className="flex items-center gap-3 text-xs text-slate-400 pt-2 border-t border-slate-900">
                                  <span className="flex items-center gap-1">
                                    <HelpCircle className="w-3.5 h-3.5 text-purple-400" />
                                    {ut.totalQuestions} Questions
                                  </span>
                                  <span>•</span>
                                  <span className="flex items-center gap-1">
                                    <Clock className="w-3.5 h-3.5 text-amber-400" />
                                    {ut.timeLimitMinutes} Mins
                                  </span>
                                </div>
                              </div>

                              {/* Send / Share Test Button */}
                              <button
                                onClick={() => {
                                  openUniversalShare({
                                    testTitle: ut.unitName,
                                    subject: ut.subject,
                                    timeLimitMinutes: ut.timeLimitMinutes,
                                    totalQuestions: ut.totalQuestions,
                                    unitTestId: ut.id,
                                  });
                                }}
                                className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs py-2.5 rounded-xl transition shadow-md shadow-blue-950/50 flex items-center justify-center gap-2 mt-2"
                              >
                                <Share2 className="w-4 h-4" />
                                <span>🚀 Share Test with Student</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 0: LIVE STUDENT PERFORMANCE MONITOR */}
        {activeTab === 'live' && (
          <div className="space-y-6">
            {/* Live Metrics Summary Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Live Active Now</span>
                  <div className="text-2xl font-black text-emerald-400 flex items-center gap-2 mt-1">
                    <span>{activeLiveCount}</span>
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                  </div>
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-950 border border-emerald-800 text-emerald-400 flex items-center justify-center">
                  <Radio className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Idle / Paused</span>
                  <div className="text-2xl font-black text-amber-400 mt-1">{idleLiveCount}</div>
                </div>
                <div className="w-10 h-10 rounded-xl bg-amber-950 border border-amber-800 text-amber-400 flex items-center justify-center">
                  <Clock className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Completed / Submitted</span>
                  <div className="text-2xl font-black text-blue-400 mt-1">{submittedLiveCount}</div>
                </div>
                <div className="w-10 h-10 rounded-xl bg-blue-950 border border-blue-800 text-blue-400 flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Telemetry & Video Stream</span>
                  <div className="text-xs font-bold text-slate-200 mt-1 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                    <span>Live Real-Time SSE Video Call Stream (12.5 FPS)</span>
                  </div>
                </div>
                <div className="w-10 h-10 rounded-xl bg-purple-950 border border-purple-800 text-purple-400 flex items-center justify-center">
                  <Activity className="w-5 h-5" />
                </div>
              </div>
            </div>

            {/* Live Student Sessions Cards Grid */}
            {filteredLiveSessions.length === 0 ? (
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-12 text-center space-y-4">
                <div className="w-16 h-16 rounded-full bg-slate-800 text-slate-400 mx-auto flex items-center justify-center">
                  <Radio className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-bold text-white">No Active Live Test Takers Right Now</h3>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  When a student inputs an Access Code and starts their test, their live question position, countdown timer, and answer palette appear here instantly in real time!
                </p>
                <div className="pt-2">
                  <button
                    onClick={() => setActiveTab('codes')}
                    className="bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs px-5 py-2.5 rounded-xl transition shadow-lg shadow-purple-950/40 inline-flex items-center gap-2"
                  >
                    <KeyRound className="w-4 h-4" />
                    Generate Access Codes for Students
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {filteredLiveSessions.map((session) => {
                  const curQIdx = session.currentQuestionIndex || 0;
                  const curQ = questionsData[curQIdx] || questionsData[0];
                  const answeredCount = session.answeredCount || 0;
                  const markedCount = session.markedCount || 0;
                  const total = session.totalQuestions || 180;
                  const progressPct = Math.round((answeredCount / total) * 100);

                  return (
                    <div
                      key={session.code}
                      className={`bg-slate-900 border rounded-3xl p-6 shadow-2xl transition space-y-5 relative ${
                        session.status === 'active'
                          ? 'border-emerald-500/50 shadow-emerald-950/20'
                          : session.status === 'idle'
                          ? 'border-amber-500/40'
                          : 'border-slate-800'
                      }`}
                    >
                      {/* Top Header */}
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="text-lg font-black text-white">{session.studentName}</h4>
                            <span className="font-mono text-xs bg-slate-950 text-purple-300 border border-slate-800 px-2.5 py-0.5 rounded-md font-bold">
                              {session.code}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-400 block mt-0.5">
                            Last Active: {new Date(session.lastActiveAt).toLocaleTimeString()}
                          </span>
                        </div>

                        {/* Status badge */}
                        <div>
                          {session.status === 'active' && (
                            <span className="bg-emerald-950 text-emerald-300 border border-emerald-800 text-[10px] font-bold px-3 py-1 rounded-full flex items-center gap-1.5 uppercase tracking-wider">
                              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                              Live Now
                            </span>
                          )}
                          {session.status === 'idle' && (
                            <span className="bg-amber-950 text-amber-300 border border-amber-800 text-[10px] font-bold px-3 py-1 rounded-full flex items-center gap-1.5 uppercase tracking-wider">
                              <span className="w-2 h-2 rounded-full bg-amber-400" />
                              Paused / Idle
                            </span>
                          )}
                          {session.status === 'submitted' && (
                            <span className="bg-blue-950 text-blue-300 border border-blue-800 text-[10px] font-bold px-3 py-1 rounded-full flex items-center gap-1.5 uppercase tracking-wider">
                              <CheckCircle2 className="w-3 h-3 text-blue-400" />
                              Submitted
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Anti-Cheating Student Live Video Proctoring Frame */}
                      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3 space-y-2">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="text-slate-300 flex items-center gap-1.5">
                            <Camera className="w-3.5 h-3.5 text-rose-400" />
                            Anti-Cheating Camera Feed
                          </span>
                          {session.cameraFrame ? (
                            <span className="bg-rose-950 text-rose-300 border border-rose-800 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping" />
                              Proctor Stream Live
                            </span>
                          ) : session.cameraActive ? (
                            <span className="bg-blue-950 text-blue-300 border border-blue-800 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-ping" />
                              Camera Connecting
                            </span>
                          ) : (
                            <span className="bg-amber-950 text-amber-300 border border-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                              No Feed / Camera Disabled
                            </span>
                          )}
                        </div>

                        <div className="relative aspect-video bg-slate-900 rounded-xl overflow-hidden border border-slate-800 flex items-center justify-center">
                          {session.cameraFrame ? (
                            <img
                              src={session.cameraFrame}
                              alt={`${session.studentName} Live Feed`}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="text-center p-3 text-slate-500 space-y-1">
                              <VideoOff className="w-6 h-6 mx-auto text-slate-600" />
                              <span className="text-[11px] block font-medium">
                                {session.cameraActive
                                  ? 'Camera active, connecting video stream...'
                                  : 'Awaiting student camera permission...'}
                              </span>
                            </div>
                          )}
                          <div className="absolute top-2 left-2 bg-slate-950/80 backdrop-blur-xs px-2 py-0.5 rounded text-[10px] font-mono text-slate-300 border border-slate-800">
                            {session.studentName}
                          </div>
                        </div>
                      </div>

                      {/* Current Question Location Box */}
                      <div className="bg-slate-950 border border-slate-800/80 rounded-2xl p-4 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-bold flex items-center gap-1.5">
                            <Compass className="w-3.5 h-3.5 text-purple-400" />
                            Currently on Question #{curQIdx + 1} / {questionsData.length || 180}
                          </span>
                          {curQ?.subject && (
                            <span className="bg-purple-950 text-purple-300 border border-purple-800/60 font-extrabold text-[10px] px-2.5 py-0.5 rounded-full">
                              {curQ.subject}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-200 line-clamp-2 font-medium italic">
                          {curQ ? `"${curQ.q}"` : 'No questions in test dataset.'}
                        </p>
                      </div>

                      {/* Live Timer & Stats Row */}
                      <div className="grid grid-cols-3 gap-2 bg-slate-950/60 border border-slate-800/60 p-3 rounded-xl text-center text-xs">
                        <div>
                          <span className="text-[10px] text-slate-500 uppercase font-bold block">Time Left</span>
                          <span className="font-mono font-bold text-amber-400 text-sm">
                            {formatTime(session.timeLeftSeconds)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-500 uppercase font-bold block">Answered</span>
                          <span className="font-bold text-emerald-400 text-sm">
                            {answeredCount} <span className="text-slate-500 text-[10px]">/ 180</span>
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-500 uppercase font-bold block">Marked Review</span>
                          <span className="font-bold text-purple-400 text-sm">{markedCount}</span>
                        </div>
                      </div>

                      {/* Visual Progress Bar */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-bold">
                          <span className="text-slate-400">Completion Progress</span>
                          <span className="text-emerald-400">{progressPct}%</span>
                        </div>
                        <div className="w-full bg-slate-950 h-2.5 rounded-full overflow-hidden flex border border-slate-800">
                          <div
                            style={{ width: `${(answeredCount / 180) * 100}%` }}
                            className="bg-emerald-500 transition-all duration-500"
                            title={`Answered: ${answeredCount}`}
                          />
                          <div
                            style={{ width: `${(markedCount / 180) * 100}%` }}
                            className="bg-purple-500 transition-all duration-500"
                            title={`Marked: ${markedCount}`}
                          />
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="pt-2 flex justify-end">
                        <button
                          onClick={() => {
                            setSelectedLiveSession(session);
                            setInspectQuestionIdx(session.currentQuestionIndex);
                          }}
                          className="bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs px-4 py-2 rounded-xl transition shadow-md shadow-purple-950/40 flex items-center gap-2"
                        >
                          <Eye className="w-4 h-4" />
                          <span>Inspect Live Question Palette</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 1: CODE GENERATOR & MANAGEMENT */}
        {activeTab === 'codes' && (
          <div className="space-y-6">
            {/* Generator Card */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
              <h3 className="font-extrabold text-base text-white flex items-center gap-2">
                <Plus className="w-5 h-5 text-purple-400" />
                Generate New Access Code(s)
              </h3>

              {genSuccessMsg && (
                <div className="bg-emerald-950/80 border border-emerald-800 text-emerald-200 text-xs p-3.5 rounded-xl flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    {genSuccessMsg}
                  </span>
                  <button
                    onClick={() => setGenSuccessMsg(null)}
                    className="text-emerald-400 font-bold hover:underline ml-4"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              <form onSubmit={handleGenerateCodes} className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">Access Code Prefix</label>
                  <input
                    type="text"
                    value={customPrefix}
                    onChange={(e) => setCustomPrefix(e.target.value.toUpperCase())}
                    placeholder="NEET"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white uppercase font-mono focus:outline-none focus:border-purple-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">Assign Unit Test (Optional)</label>
                  <select
                    value={selectedUnitTestForCode}
                    onChange={(e) => setSelectedUnitTestForCode(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-purple-500"
                  >
                    <option value="">-- Full Mock NEET Test --</option>
                    {unitTests.map((ut) => (
                      <option key={ut.id} value={ut.id}>
                        [{ut.subject}] {ut.unitName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">Number of Access Codes</label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={genCount}
                    onChange={(e) => setGenCount(Math.min(50, Math.max(1, parseInt(e.target.value) || 1)))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-purple-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isGenerating}
                  className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs py-2.5 px-6 rounded-xl shadow-lg transition flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isGenerating ? (
                    <span>Generating...</span>
                  ) : (
                    <>
                      <KeyRound className="w-4 h-4" />
                      <span>Create {genCount} Code(s)</span>
                    </>
                  )}
                </button>
              </form>
            </div>

            {/* Codes List Table */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
              <div className="p-4 border-b border-slate-800 flex items-center justify-between">
                <h4 className="font-bold text-sm text-white">All Generated Access Codes</h4>
                <span className="text-xs text-slate-400">
                  Total Active: {codes.filter((c) => c.status === 'active').length}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-slate-950 text-slate-400 uppercase text-[10px] tracking-wider font-semibold border-b border-slate-800">
                    <tr>
                      <th className="px-6 py-3.5">Access Code</th>
                      <th className="px-6 py-3.5">Status</th>
                      <th className="px-6 py-3.5">Assigned Student</th>
                      <th className="px-6 py-3.5">Created At</th>
                      <th className="px-6 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-medium">
                    {filteredCodes.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                          No Access Codes found. Click above to generate one!
                        </td>
                      </tr>
                    ) : (
                      filteredCodes.map((c) => (
                        <tr key={c.code} className="hover:bg-slate-800/40 transition">
                          <td className="px-6 py-4 font-mono font-bold text-purple-300">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span>{c.code}</span>
                              <button
                                onClick={() => handleCopyCode(c.code)}
                                className="text-slate-500 hover:text-purple-300 transition"
                                title="Copy code only"
                              >
                                {copiedCode === c.code ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                onClick={() => handleCopyTestLink(c.code)}
                                className="text-slate-400 hover:text-blue-300 transition flex items-center gap-1 text-[10px] bg-slate-800 hover:bg-slate-700 px-2 py-0.5 rounded border border-slate-700/80 ml-1"
                                title="Copy direct test link with this Access Code pre-filled"
                              >
                                {copiedLink === c.code ? (
                                  <span className="text-emerald-400 font-bold flex items-center gap-1">
                                    <Check className="w-3 h-3" /> Link Copied!
                                  </span>
                                ) : (
                                  <>
                                    <Share2 className="w-3 h-3 text-blue-400" />
                                    <span>Copy Direct Link</span>
                                  </>
                                )}
                              </button>
                            </div>
                            {c.unitTestTitle && (
                              <span className="text-[10px] text-blue-300 bg-blue-950 border border-blue-800 px-2 py-0.5 rounded font-sans font-bold inline-block mt-1">
                                🎯 {c.unitTestTitle}
                              </span>
                            )}
                          </td>

                          <td className="px-6 py-4">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                                c.status === 'active'
                                  ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                                  : c.status === 'in_use'
                                  ? 'bg-amber-950 text-amber-300 border-amber-800 animate-pulse'
                                  : c.status === 'used'
                                  ? 'bg-slate-800 text-slate-400 border-slate-700'
                                  : 'bg-rose-950 text-rose-300 border-rose-800'
                              }`}
                            >
                              {c.status === 'active'
                                ? 'Active (1-Time)'
                                : c.status === 'in_use'
                                ? 'Test In Progress'
                                : c.status === 'used'
                                ? 'Completed / Expired'
                                : 'Revoked'}
                            </span>
                          </td>

                          <td className="px-6 py-4 text-slate-200">
                            {c.assignedStudentName || <span className="text-slate-600">— Unassigned —</span>}
                          </td>

                          <td className="px-6 py-4 text-slate-400 text-[11px]">
                            {new Date(c.createdAt).toLocaleDateString()} {new Date(c.createdAt).toLocaleTimeString()}
                          </td>

                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  openUniversalShare({
                                    testTitle: c.unitTestTitle || 'NEET Practice Exam',
                                    subject: c.unitTestTitle ? 'Custom Test' : 'Full Mock',
                                    timeLimitMinutes: 180,
                                    existingCode: c.code,
                                    studentName: c.assignedStudentName,
                                    unitTestId: c.unitTestId,
                                  });
                                }}
                                className="text-blue-300 hover:text-blue-200 text-[11px] font-bold bg-blue-950/70 hover:bg-blue-900 px-2.5 py-1 rounded-lg border border-blue-800/60 transition cursor-pointer flex items-center gap-1"
                                title="Share this code via WhatsApp, Telegram, Email, Link, or QR Slip"
                              >
                                <Share2 className="w-3 h-3 text-blue-400" />
                                <span>Share</span>
                              </button>
                              {c.status === 'active' || c.status === 'in_use' ? (
                                <button
                                  type="button"
                                  onClick={() => handleRevokeCode(c.code)}
                                  className="text-rose-400 hover:text-rose-300 text-[11px] font-bold bg-rose-950/40 hover:bg-rose-900/60 px-3 py-1 rounded-lg border border-rose-800/40 transition cursor-pointer"
                                  title="Revoke this code immediately so no student can enter or continue using it"
                                >
                                  Revoke
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleReactivateCode(c.code)}
                                  className="text-emerald-400 hover:text-emerald-300 text-[11px] font-bold bg-emerald-950/40 hover:bg-emerald-900/60 px-2.5 py-1 rounded-lg border border-emerald-800/40 transition cursor-pointer"
                                  title="Reactivate this code so it can be used for another test attempt"
                                >
                                  Reactivate
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteCode(c.code)}
                                className="text-slate-400 hover:text-red-400 text-[11px] bg-slate-800 hover:bg-slate-700 p-1.5 rounded-lg border border-slate-700 transition cursor-pointer"
                                title="Permanently delete this Access Code from the system"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: AUTOMATIC STUDENT PERFORMANCE RESULTS */}
        {activeTab === 'results' && (
          <div className="space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-base text-white flex items-center gap-2">
                  <Award className="w-5 h-5 text-emerald-400" />
                  Auto-Synced Student Performance Submissions
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  When any student completes or submits their test, their complete performance report appears here automatically.
                </p>
              </div>

              <span className="text-xs font-mono bg-emerald-950 text-emerald-300 px-3 py-1.5 rounded-xl border border-emerald-800">
                {results.length} Submitted
              </span>
            </div>

            {/* Student Results Table */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-slate-950 text-slate-400 uppercase text-[10px] tracking-wider font-semibold border-b border-slate-800">
                    <tr>
                      <th className="px-6 py-3.5">Student Name</th>
                      <th className="px-6 py-3.5">Access Code Used</th>
                      <th className="px-6 py-3.5">Total Marks (/720)</th>
                      <th className="px-6 py-3.5">Percentage</th>
                      <th className="px-6 py-3.5">Subject Breakdown</th>
                      <th className="px-6 py-3.5">Submitted At</th>
                      <th className="px-6 py-3.5 text-right">Inspect</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-medium">
                    {filteredResults.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                          No student test submissions recorded yet. Once a student enters an Access Code and submits, their score card will auto-sync here instantly.
                        </td>
                      </tr>
                    ) : (
                      filteredResults.map((r) => (
                        <tr key={r.id} className="hover:bg-slate-800/40 transition">
                          <td className="px-6 py-4 font-bold text-white">{r.studentName}</td>
                          <td className="px-6 py-4 font-mono text-purple-300">{r.code}</td>
                          <td className="px-6 py-4">
                            <span className="text-sm font-black text-blue-400">{r.totalScore}</span>
                            <span className="text-slate-500 text-[10px]"> / 720</span>
                          </td>
                          <td className="px-6 py-4">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                                r.percentage >= 60
                                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                                  : r.percentage >= 40
                                  ? 'bg-amber-950 text-amber-300 border border-amber-800'
                                  : 'bg-rose-950 text-rose-300 border border-rose-800'
                              }`}
                            >
                              {r.percentage}%
                            </span>
                          </td>

                          {/* Sectional pills */}
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {r.sectionScores.map((sec) => (
                                <span
                                  key={sec.subject}
                                  className="bg-slate-950 border border-slate-800 text-[10px] px-2 py-0.5 rounded text-slate-300"
                                >
                                  {sec.subject[0]}: <strong>{sec.score}</strong>
                                </span>
                              ))}
                            </div>
                          </td>

                          <td className="px-6 py-4 text-slate-400 text-[11px]">
                            {new Date(r.submittedAt).toLocaleTimeString()} ·{' '}
                            {new Date(r.submittedAt).toLocaleDateString()}
                          </td>

                          <td className="px-6 py-4 text-right">
                            <button
                              onClick={() => setSelectedResult(r)}
                              className="bg-purple-950/60 hover:bg-purple-900 text-purple-200 text-[11px] font-bold px-3 py-1.5 rounded-lg border border-purple-800/60 transition inline-flex items-center gap-1.5"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              View Report
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Live Question Palette Inspector Modal */}
        {selectedLiveSession && (
          <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-50 flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-4xl w-full p-6 sm:p-8 space-y-6 shadow-2xl relative my-8">
              <button
                onClick={() => setSelectedLiveSession(null)}
                className="absolute top-5 right-5 text-slate-500 hover:text-slate-300 p-1 rounded-lg hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="border-b border-slate-800 pb-4 flex items-center justify-between pr-8">
                <div>
                  <div className="flex items-center gap-2">
                    <Radio className="w-5 h-5 text-rose-500 animate-pulse" />
                    <h3 className="text-xl font-black text-white">Live Student Inspector</h3>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Student: <strong className="text-white">{selectedLiveSession.studentName}</strong> (Code:{' '}
                    <span className="font-mono text-purple-300">{selectedLiveSession.code}</span>)
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Time Remaining</span>
                  <span className="font-mono text-lg font-bold text-amber-400">
                    {formatTime(selectedLiveSession.timeLeftSeconds)}
                  </span>
                </div>
              </div>

              {/* Anti-Cheating Video Proctoring Live View in Inspector */}
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                <div className="md:col-span-1 relative aspect-video bg-slate-900 rounded-xl overflow-hidden border border-slate-800 flex items-center justify-center">
                  {selectedLiveSession.cameraFrame ? (
                    <img
                      src={selectedLiveSession.cameraFrame}
                      alt={`${selectedLiveSession.studentName} Live Feed`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="text-center p-3 text-slate-500 space-y-1">
                      <VideoOff className="w-6 h-6 mx-auto text-amber-500" />
                      <span className="text-[11px] block text-amber-300 font-medium">Camera Feed Disconnected / Pending</span>
                    </div>
                  )}
                  <div className="absolute top-2 left-2 bg-slate-950/80 backdrop-blur-xs px-2 py-0.5 rounded text-[10px] font-mono text-slate-300 border border-slate-800">
                    Proctor Stream
                  </div>
                </div>

                <div className="md:col-span-2 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-300 flex items-center gap-2">
                      <Camera className="w-4 h-4 text-rose-400 animate-pulse" />
                      Live Camera Anti-Cheating Proctoring Feed
                    </span>
                    {selectedLiveSession.cameraFrame ? (
                      <span className="bg-emerald-950 text-emerald-300 border border-emerald-800 text-[10px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1.5 uppercase tracking-wider">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                        Live Feed Active
                      </span>
                    ) : selectedLiveSession.cameraActive ? (
                      <span className="bg-blue-950 text-blue-300 border border-blue-800 text-[10px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1.5 uppercase tracking-wider">
                        <span className="w-2 h-2 rounded-full bg-blue-400 animate-ping" />
                        Camera Connecting
                      </span>
                    ) : (
                      <span className="bg-amber-950 text-amber-300 border border-amber-800 text-[10px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1.5 uppercase tracking-wider">
                        <AlertCircle className="w-3 h-3 text-amber-400" />
                        Awaiting Camera Permission
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-400 leading-relaxed">
                    Continuous video feed of <strong className="text-white">{selectedLiveSession.studentName}</strong>. The teacher can monitor for suspicious activity without revealing the teacher's screen to the student.
                  </p>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] pt-1 font-mono text-slate-400">
                    <span className="flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                      Anti-Cheating Status: Operational
                    </span>
                    <span className="flex items-center gap-1">
                      <Activity className="w-3.5 h-3.5 text-purple-400" />
                      Live Stream Telemetry
                    </span>
                  </div>
                </div>
              </div>

              {/* Live Proctor Chat Interface with Student */}
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-purple-400" />
                    <h4 className="text-xs font-bold text-white">
                      Live Proctor Chat with <span className="text-purple-300">{selectedLiveSession.studentName}</span>
                    </h4>
                  </div>
                  <span className="text-[10px] text-slate-400 bg-slate-900 border border-slate-800 px-2 py-0.5 rounded">
                    Code: {selectedLiveSession.code}
                  </span>
                </div>

                {/* Messages List Container */}
                <div className="bg-slate-900 rounded-xl p-3 border border-slate-800/80 max-h-48 overflow-y-auto space-y-2 text-xs">
                  {(!selectedLiveSession.chatMessages || selectedLiveSession.chatMessages.length === 0) ? (
                    <div className="p-4 text-center text-slate-500 text-xs">
                      No chat messages yet. Type a message below to communicate directly with {selectedLiveSession.studentName}.
                    </div>
                  ) : (
                    selectedLiveSession.chatMessages.map((msg) => {
                      const isTeacher = msg.sender === 'teacher';
                      const msgTime = new Date(msg.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      });

                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isTeacher ? 'items-end' : 'items-start'}`}
                        >
                          <div className="flex items-center gap-1.5 mb-0.5 text-[10px] text-slate-400">
                            <span>{isTeacher ? 'You (Teacher)' : selectedLiveSession.studentName}</span>
                            <span>•</span>
                            <span>{msgTime}</span>
                          </div>
                          <div
                            className={`max-w-[80%] rounded-xl px-3 py-1.5 leading-relaxed text-xs ${
                              isTeacher
                                ? 'bg-purple-600 text-white rounded-tr-none font-medium'
                                : 'bg-slate-800 text-slate-200 border border-slate-700 rounded-tl-none'
                            }`}
                          >
                            {msg.text}
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={teacherChatBottomRef} />
                </div>

                {/* Teacher Chat Send Form */}
                <form onSubmit={handleSendTeacherChat} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={teacherChatInput}
                    onChange={(e) => setTeacherChatInput(e.target.value)}
                    placeholder={`Send warning or note to ${selectedLiveSession.studentName}...`}
                    className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
                  />
                  <button
                    type="submit"
                    disabled={!teacherChatInput.trim()}
                    className="bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs px-4 py-2 rounded-xl transition flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send</span>
                  </button>
                </form>
              </div>

              {/* 180 Questions Grid Palette */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                  <span>Question Palette (1 - 180)</span>
                  <div className="flex items-center gap-3 text-[10px]">
                    <span className="flex items-center gap-1">
                      <span className="w-3 h-3 rounded bg-emerald-500 inline-block" /> Answered
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-3 h-3 rounded bg-purple-500 inline-block" /> Review
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-3 h-3 rounded bg-slate-700 inline-block" /> Visited
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-3 h-3 rounded ring-2 ring-amber-400 inline-block" /> Current
                    </span>
                  </div>
                </div>

                <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 max-h-56 overflow-y-auto grid grid-cols-10 sm:grid-cols-18 gap-1.5 text-center">
                  {Array.from({ length: 180 }, (_, i) => {
                    const isAns = !!selectedLiveSession.answers[i];
                    const isMrk = !!selectedLiveSession.marked[i];
                    const isVis = !!selectedLiveSession.visited[i];
                    const isCur = selectedLiveSession.currentQuestionIndex === i;

                    let bg = 'bg-slate-800/60 text-slate-400';
                    if (isAns && isMrk) bg = 'bg-purple-600 text-white font-bold';
                    else if (isAns) bg = 'bg-emerald-600 text-white font-bold';
                    else if (isMrk) bg = 'bg-purple-800 text-purple-200';
                    else if (isVis) bg = 'bg-slate-700 text-slate-200';

                    return (
                      <button
                        key={i}
                        onClick={() => setInspectQuestionIdx(i)}
                        className={`h-7 text-[10px] font-mono rounded-lg transition relative ${bg} ${
                          isCur ? 'ring-2 ring-amber-400 ring-offset-1 ring-offset-slate-950 scale-105 z-10' : ''
                        }`}
                        title={`Q#${i + 1}: ${isAns ? 'Answered (' + selectedLiveSession.answers[i] + ')' : 'Not Answered'}`}
                      >
                        {i + 1}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Inspected Question Card Details */}
              {(() => {
                const q = questionsData[inspectQuestionIdx] || questionsData[0];
                if (!q) {
                  return (
                    <div className="bg-slate-950 p-5 rounded-2xl border border-slate-800 text-center text-slate-400 text-xs">
                      No question data available (all questions removed from dataset).
                    </div>
                  );
                }
                const studentAnswer = selectedLiveSession.answers[inspectQuestionIdx];
                const isMarked = selectedLiveSession.marked[inspectQuestionIdx];

                return (
                  <div className="bg-slate-950 p-5 rounded-2xl border border-slate-800 space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-3 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="bg-purple-900 text-purple-200 font-black px-2.5 py-1 rounded-lg">
                          Question #{inspectQuestionIdx + 1}
                        </span>
                        <span className="text-slate-300 font-bold">{q.subject}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {isMarked && (
                          <span className="bg-purple-950 text-purple-300 border border-purple-800 text-[10px] px-2 py-0.5 rounded font-bold">
                            Marked For Review
                          </span>
                        )}
                        {inspectQuestionIdx === selectedLiveSession.currentQuestionIndex && (
                          <span className="bg-amber-950 text-amber-300 border border-amber-800 text-[10px] px-2 py-0.5 rounded font-bold animate-pulse">
                            Student Currently Here
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="text-sm text-white font-medium">{q.q}</p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {q.opts.map((opt, oIdx) => {
                        const optKey = ['A', 'B', 'C', 'D'][oIdx];
                        const isSelectedByStudent = studentAnswer === optKey;

                        return (
                          <div
                            key={optKey}
                            className={`p-3 rounded-xl border flex items-start gap-2.5 transition ${
                              isSelectedByStudent
                                ? 'bg-emerald-950/80 border-emerald-500 text-emerald-200 font-bold'
                                : 'bg-slate-900/60 border-slate-800 text-slate-300'
                            }`}
                          >
                            <span
                              className={`w-5 h-5 rounded-full text-[10px] flex items-center justify-center font-bold shrink-0 ${
                                isSelectedByStudent
                                  ? 'bg-emerald-500 text-slate-950'
                                  : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {optKey}
                            </span>
                            <span>{opt}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              <div className="pt-2 flex justify-end">
                <button
                  onClick={() => setSelectedLiveSession(null)}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold px-5 py-2.5 rounded-xl transition"
                >
                  Close Live Inspector
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Detailed Student Score Card Modal */}
        {selectedResult && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-3xl w-full p-6 sm:p-8 space-y-6 shadow-2xl relative my-8">
              <button
                onClick={() => setSelectedResult(null)}
                className="absolute top-5 right-5 text-slate-500 hover:text-slate-300 p-1 rounded-lg hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="border-b border-slate-800 pb-4">
                <span className="text-xs font-bold text-purple-400 uppercase tracking-widest block">
                  Student Detailed Report
                </span>
                <h3 className="text-2xl font-black text-white">{selectedResult.studentName}</h3>
                <p className="text-xs text-slate-400 font-mono mt-1">
                  Access Code: {selectedResult.code} · Submitted:{' '}
                  {new Date(selectedResult.submittedAt).toLocaleString()}
                </p>
              </div>

              {/* Total Score Header */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-950 p-4 rounded-2xl border border-slate-800 text-center">
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-bold">Total Score</span>
                  <div className="text-2xl font-black text-blue-400">{selectedResult.totalScore} / 720</div>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-bold">Percentage</span>
                  <div className="text-2xl font-black text-emerald-400">{selectedResult.percentage}%</div>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-bold">Correct / Wrong</span>
                  <div className="text-lg font-bold text-slate-200 mt-1">
                    <span className="text-emerald-400">{selectedResult.totalCorrect}</span> /{' '}
                    <span className="text-rose-400">{selectedResult.totalWrong}</span>
                  </div>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-bold">Unattempted</span>
                  <div className="text-lg font-bold text-slate-400 mt-1">{selectedResult.totalUnattempted}</div>
                </div>
              </div>

              {/* Section Breakdown */}
              <div className="space-y-3">
                <h4 className="font-bold text-xs uppercase text-slate-300">Sectional Scores</h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {selectedResult.sectionScores.map((sec) => (
                    <div key={sec.subject} className="bg-slate-950 border border-slate-800 p-3 rounded-xl text-xs">
                      <div className="font-bold text-white mb-1">{sec.subject}</div>
                      <div className="font-mono font-bold text-purple-400">{sec.score} / 180</div>
                      <div className="text-[10px] text-slate-400 mt-1">
                        C: {sec.correct} · W: {sec.wrong} · U: {sec.unattempted}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  onClick={() => setSelectedResult(null)}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold px-5 py-2.5 rounded-xl transition"
                >
                  Close Report
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal 1: Create New Folder */}
        {isNewFolderModalOpen && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl relative">
              <button
                onClick={() => setIsNewFolderModalOpen(false)}
                className="absolute top-5 right-5 text-slate-500 hover:text-slate-300 transition"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
                <div className="w-10 h-10 rounded-xl bg-blue-950 border border-blue-800 text-blue-400 flex items-center justify-center">
                  <FolderPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-white">Create Test Folder</h3>
                  <p className="text-xs text-slate-400">Group unit tests by chapter or topic</p>
                </div>
              </div>

              <form onSubmit={handleCreateFolder} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    Folder Name <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="e.g., Physics Unit-Wise Tests or Class 12th Botany"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">Description (Optional)</label>
                  <textarea
                    rows={3}
                    value={newFolderDesc}
                    onChange={(e) => setNewFolderDesc(e.target.value)}
                    placeholder="Brief description of tests included in this folder..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsNewFolderModalOpen(false)}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs px-4 py-2.5 rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-lg shadow-blue-950/40"
                  >
                    Create Folder
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal 2: Create New Unit Test */}
        {isNewUnitTestModalOpen && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-2xl w-full p-6 space-y-5 shadow-2xl relative my-8 max-h-[90vh] flex flex-col">
              <button
                onClick={() => setIsNewUnitTestModalOpen(false)}
                className="absolute top-5 right-5 text-slate-500 hover:text-slate-300 transition"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3 border-b border-slate-800 pb-4 shrink-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-950 border border-emerald-800 text-emerald-400 flex items-center justify-center">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-white">Create Unit Test</h3>
                  <p className="text-xs text-slate-400">Define custom question set and duration for students</p>
                </div>
              </div>

              <form onSubmit={handleCreateUnitTest} className="space-y-4 overflow-y-auto pr-1">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">Target Folder</label>
                  <select
                    value={selectedFolderForUnitTest}
                    onChange={(e) => setSelectedFolderForUnitTest(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                  >
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        📁 {f.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      Unit Test Title <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={newUnitTestName}
                      onChange={(e) => setNewUnitTestName(e.target.value)}
                      placeholder="e.g., Unit 1: Kinematics & Laws of Motion"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">Subject</label>
                    <select
                      value={newUnitTestSubject}
                      onChange={(e) => {
                        const subj = e.target.value as SubjectType | 'Full Mock';
                        setNewUnitTestSubject(subj);
                        setNewUnitTestQuestionIds([]);
                      }}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                    >
                      <option value="Physics">Physics</option>
                      <option value="Chemistry">Chemistry</option>
                      <option value="Botany">Botany</option>
                      <option value="Zoology">Zoology</option>
                      <option value="Full Mock">Full Mock (All Subjects)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      Time Limit (Minutes)
                    </label>
                    <input
                      type="number"
                      min="5"
                      max="180"
                      value={newUnitTestTimeLimit}
                      onChange={(e) => setNewUnitTestTimeLimit(parseInt(e.target.value) || 30)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      Description (Optional)
                    </label>
                    <input
                      type="text"
                      value={newUnitTestDesc}
                      onChange={(e) => setNewUnitTestDesc(e.target.value)}
                      placeholder="e.g., Unit 1 practice questions"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* Question Selection Section */}
                <div className="space-y-3 pt-2 border-t border-slate-800">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-300 flex items-center gap-2">
                      <HelpCircle className="w-4 h-4 text-emerald-400" />
                      <span>Select Questions for this Unit Test</span>
                    </label>
                    <span className="text-[11px] text-emerald-400 font-bold bg-emerald-950 border border-emerald-800 px-2.5 py-0.5 rounded-full">
                      {newUnitTestQuestionIds.length > 0
                        ? `${newUnitTestQuestionIds.length} Custom Selected`
                        : `Default Auto (${
                            newUnitTestSubject === 'Full Mock'
                              ? allQuestionsBank.length
                              : allQuestionsBank.filter((q) => q.subject === newUnitTestSubject).length
                          } Questions)`}
                    </span>
                  </div>

                  {/* Preset Buttons */}
                  <div className="flex items-center gap-2 flex-wrap text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        const matching =
                          newUnitTestSubject === 'Full Mock'
                            ? allQuestionsBank
                            : allQuestionsBank.filter((q) => q.subject === newUnitTestSubject);
                        setNewUnitTestQuestionIds(matching.map((q) => q.id));
                      }}
                      className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-1 rounded-lg text-[11px] font-bold border border-slate-700"
                    >
                      Select All Subject Questions ({allQuestionsBank.filter((q) => newUnitTestSubject === 'Full Mock' || q.subject === newUnitTestSubject).length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewUnitTestQuestionIds([])}
                      className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-3 py-1 rounded-lg text-[11px] border border-slate-700"
                    >
                      Reset / Auto-Pick All
                    </button>
                  </div>

                  {/* Questions Checklist Box */}
                  <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3 max-h-48 overflow-y-auto space-y-2">
                    {allQuestionsBank
                      .filter((q) => newUnitTestSubject === 'Full Mock' || q.subject === newUnitTestSubject)
                      .map((q) => {
                        const isChecked =
                          newUnitTestQuestionIds.length === 0
                            ? true
                            : newUnitTestQuestionIds.includes(q.id);

                        return (
                          <div
                            key={q.id}
                            onClick={() => {
                              let currentSelected = newUnitTestQuestionIds;
                              if (currentSelected.length === 0) {
                                const allInSubj = allQuestionsBank
                                  .filter((x) => newUnitTestSubject === 'Full Mock' || x.subject === newUnitTestSubject)
                                  .map((x) => x.id);
                                currentSelected = allInSubj;
                              }

                              if (currentSelected.includes(q.id)) {
                                setNewUnitTestQuestionIds(currentSelected.filter((id) => id !== q.id));
                              } else {
                                setNewUnitTestQuestionIds([...currentSelected, q.id]);
                              }
                            }}
                            className={`p-2.5 rounded-xl border text-xs cursor-pointer transition flex items-start gap-2.5 ${
                              isChecked
                                ? 'bg-slate-900 border-emerald-500/50 text-white'
                                : 'bg-slate-950 border-slate-800/80 text-slate-500 opacity-60'
                            }`}
                          >
                            <div className="mt-0.5 shrink-0">
                              {isChecked ? (
                                <CheckSquare className="w-4 h-4 text-emerald-400" />
                              ) : (
                                <Square className="w-4 h-4 text-slate-600" />
                              )}
                            </div>
                            <div className="space-y-0.5 leading-snug">
                              <span className="font-bold text-slate-300 text-[11px]">
                                Q{q.id}. [{q.subject}]
                              </span>
                              <p className="line-clamp-2 text-slate-200">{q.q}</p>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 flex justify-end gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsNewUnitTestModalOpen(false)}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs px-4 py-2.5 rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-lg shadow-emerald-950/40"
                  >
                    Save Unit Test
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal 3: Universal Share Test Modal (WhatsApp, Telegram, Email, Link, QR Slip, Print) */}
        {universalShareTarget && (
          <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-50 flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full p-6 space-y-5 shadow-2xl relative my-8">
              <button
                onClick={() => {
                  setUniversalShareTarget(null);
                  setGeneratedShareCode(null);
                  setShowQrCode(false);
                }}
                className="absolute top-5 right-5 text-slate-500 hover:text-slate-300 transition"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Header */}
              <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
                <div className="w-10 h-10 rounded-xl bg-blue-950 border border-blue-800 text-blue-400 flex items-center justify-center shrink-0">
                  <Share2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-white">Share Test with Student</h3>
                  <p className="text-xs text-slate-400 line-clamp-1">{universalShareTarget.testTitle}</p>
                </div>
              </div>

              {/* Test Info Summary Badge */}
              <div className="bg-slate-950 border border-slate-800 p-3.5 rounded-2xl text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-white line-clamp-1">{universalShareTarget.testTitle}</span>
                  <span className="bg-blue-950 text-blue-300 border border-blue-800 text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase shrink-0">
                    {universalShareTarget.subject}
                  </span>
                </div>
                <div className="text-slate-400 flex items-center gap-3 text-[11px] pt-1 border-t border-slate-900">
                  <span>Questions: <strong className="text-purple-300">{universalShareTarget.totalQuestions || 180}</strong></span>
                  <span>•</span>
                  <span>Duration: <strong className="text-amber-300">{universalShareTarget.timeLimitMinutes} Mins</strong></span>
                </div>
              </div>

              {!generatedShareCode ? (
                /* Step 1: Assign Student & Generate Access Code */
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      Assign to Student Name (Optional)
                    </label>
                    <input
                      type="text"
                      value={shareStudentName}
                      onChange={(e) => setShareStudentName(e.target.value)}
                      placeholder="e.g., Rahul Sharma"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-blue-500"
                    />
                    <span className="text-[10px] text-slate-500 mt-1 block">
                      Student's name will appear on their test screen, invitation message, and printable pass.
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      Access Code Custom Prefix
                    </label>
                    <input
                      type="text"
                      maxLength={8}
                      value={shareCustomPrefix}
                      onChange={(e) => setShareCustomPrefix(e.target.value.toUpperCase())}
                      placeholder="e.g., NEET, PHY, MOCK"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs font-mono uppercase text-white placeholder-slate-600 focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={isGeneratingShare}
                    onClick={handleGenerateShareCodeForTarget}
                    className="w-full bg-blue-600 hover:bg-blue-500 disabled:bg-blue-800 text-white font-bold text-xs py-3 rounded-xl transition shadow-lg shadow-blue-950/50 flex items-center justify-center gap-2"
                  >
                    {isGeneratingShare ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <KeyRound className="w-4 h-4" />
                    )}
                    <span>{isGeneratingShare ? 'Generating Code...' : 'Generate Dedicated Student Access Link'}</span>
                  </button>
                </div>
              ) : (
                /* Step 2: Full Multi-Channel Share Options */
                <div className="space-y-4">
                  {/* Access Code Highlight Banner */}
                  <div className="bg-gradient-to-br from-emerald-950/90 to-slate-950 border border-emerald-800/80 p-4 rounded-2xl text-center space-y-1.5 shadow-lg">
                    <span className="text-[10px] text-emerald-300 uppercase font-bold tracking-widest block">
                      Dedicated Student Access Code
                    </span>
                    <div className="text-3xl font-black font-mono text-white tracking-widest select-all">
                      {generatedShareCode.code}
                    </div>
                    {shareStudentName && (
                      <div className="text-xs font-medium text-emerald-200 pt-0.5">
                        Assigned to: <strong className="text-white">{shareStudentName}</strong>
                      </div>
                    )}
                  </div>

                  {/* Primary Direct Link & Code Copy Buttons */}
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => handleCopyTestLink(generatedShareCode.code)}
                      className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs py-2.5 rounded-xl border border-blue-500 transition flex items-center justify-center gap-2 shadow-md shadow-blue-950/40"
                    >
                      {copiedLink === generatedShareCode.code ? (
                        <span className="text-emerald-300 flex items-center gap-1.5 font-bold">
                          <Check className="w-4 h-4" /> Direct Test Link Copied to Clipboard!
                        </span>
                      ) : (
                        <>
                          <Share2 className="w-4 h-4 text-blue-200" />
                          <span>Copy 1-Click Student Test Link</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyCode(generatedShareCode.code)}
                      className="w-full bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs py-2.5 rounded-xl border border-slate-700 transition flex items-center justify-center gap-2"
                    >
                      {copiedCode === generatedShareCode.code ? (
                        <span className="text-emerald-400 flex items-center gap-1.5">
                          <Check className="w-3.5 h-3.5" /> Access Code Copied!
                        </span>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-slate-400" />
                          <span>Copy Access Code Only ({generatedShareCode.code})</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Instant Social & Direct Messaging Channels */}
                  <div className="space-y-2 pt-1 border-t border-slate-800">
                    <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                      Share via Message or App
                    </label>

                    <div className="grid grid-cols-2 gap-2">
                      {/* WhatsApp Button */}
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(
                          `Hello ${shareStudentName || 'Student'},\n\nHere is your test link for *${universalShareTarget.testTitle}*:\n\n🔗 ${window.location.origin}/?code=${generatedShareCode.code}\n\n• Access Code: *${generatedShareCode.code}*\n• Subject: ${universalShareTarget.subject}\n• Duration: ${universalShareTarget.timeLimitMinutes} Mins\n\nPlease click the link to start your online practice examination.`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs py-2.5 px-3 rounded-xl border border-emerald-500 transition flex items-center justify-center gap-2 shadow-sm"
                      >
                        <MessageCircle className="w-4 h-4 text-emerald-100" />
                        <span>WhatsApp</span>
                      </a>

                      {/* Telegram Button */}
                      <a
                        href={`https://t.me/share/url?url=${encodeURIComponent(
                          `${window.location.origin}/?code=${generatedShareCode.code}`
                        )}&text=${encodeURIComponent(
                          `Hello ${shareStudentName || 'Student'}, here is your practice test link for ${universalShareTarget.testTitle}. Access Code: ${generatedShareCode.code}`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs py-2.5 px-3 rounded-xl border border-sky-500 transition flex items-center justify-center gap-2 shadow-sm"
                      >
                        <Send className="w-4 h-4 text-sky-100" />
                        <span>Telegram</span>
                      </a>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {/* Email Button */}
                      <a
                        href={`mailto:?subject=${encodeURIComponent(
                          `Online Test Access Pass: ${universalShareTarget.testTitle}`
                        )}&body=${encodeURIComponent(
                          `Hello ${shareStudentName || 'Student'},\n\nYou have been assigned the practice test "${universalShareTarget.testTitle}".\n\nDirect Test Link:\n${window.location.origin}/?code=${generatedShareCode.code}\n\nAccess Code: ${generatedShareCode.code}\nSubject: ${universalShareTarget.subject}\nDuration: ${universalShareTarget.timeLimitMinutes} Minutes\n\nPlease ensure your camera is enabled for proctoring before beginning.`
                        )}`}
                        className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs py-2.5 px-3 rounded-xl border border-slate-700 transition flex items-center justify-center gap-2"
                      >
                        <Mail className="w-4 h-4 text-slate-400" />
                        <span>Email Student</span>
                      </a>

                      {/* QR Code Toggle Button */}
                      <button
                        type="button"
                        onClick={() => setShowQrCode(!showQrCode)}
                        className={`font-bold text-xs py-2.5 px-3 rounded-xl border transition flex items-center justify-center gap-2 ${
                          showQrCode
                            ? 'bg-purple-900 border-purple-600 text-purple-200'
                            : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                        }`}
                      >
                        <QrCode className="w-4 h-4 text-purple-400" />
                        <span>{showQrCode ? 'Hide QR' : 'Show QR Code'}</span>
                      </button>
                    </div>
                  </div>

                  {/* QR Code Section (if toggled) */}
                  {showQrCode && (
                    <div className="bg-slate-950 border border-slate-800 p-4 rounded-2xl flex flex-col items-center gap-3 text-center animate-in fade-in zoom-in-95 duration-150">
                      <div className="bg-white p-2.5 rounded-2xl shadow-xl">
                        <img
                          src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
                            `${window.location.origin}/?code=${generatedShareCode.code}`
                          )}`}
                          alt="Test QR Code"
                          className="w-36 h-36"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <div className="text-xs text-slate-300">
                        <p className="font-bold text-white">Scan with Camera to Start Test</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Students can open their phone camera to scan and enter automatically.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Printable Exam Slip & Student Preview Actions */}
                  <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handlePrintSlip}
                      className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs px-3.5 py-2 rounded-xl border border-slate-700 transition flex items-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5 text-slate-400" />
                      <span>Print Exam Pass Slip</span>
                    </button>

                    <a
                      href={`${window.location.origin}/?code=${generatedShareCode.code}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-400 hover:text-blue-300 text-xs font-bold transition flex items-center gap-1 px-2 py-1"
                    >
                      <span>Preview Test as Student</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div className="pt-1 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setUniversalShareTarget(null);
                        setGeneratedShareCode(null);
                        setShowQrCode(false);
                      }}
                      className="text-xs font-bold text-slate-400 hover:text-white px-4 py-1.5"
                    >
                      Done / Close
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Modal 4: Preview Unit Test Questions */}
        {previewUnitTest && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-3xl w-full p-6 space-y-5 shadow-2xl relative my-8 max-h-[90vh] flex flex-col">
              <button
                onClick={() => setPreviewUnitTest(null)}
                className="absolute top-5 right-5 text-slate-500 hover:text-slate-300 transition"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="border-b border-slate-800 pb-4 shrink-0">
                <span className="text-[10px] font-bold text-blue-400 uppercase tracking-widest block">
                  Question Bank Preview
                </span>
                <h3 className="text-xl font-black text-white">{previewUnitTest.unitName}</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Subject: <strong className="text-blue-300">{previewUnitTest.subject}</strong> · Questions:{' '}
                  <strong className="text-purple-300">{previewUnitTest.totalQuestions}</strong> · Time Limit:{' '}
                  <strong className="text-amber-300">{previewUnitTest.timeLimitMinutes} Mins</strong>
                </p>
              </div>

              <div className="overflow-y-auto space-y-4 pr-1">
                {allQuestionsBank
                  .filter((q) => previewUnitTest.questionIds.includes(q.id))
                  .map((q, idx) => (
                    <div key={q.id} className="bg-slate-950 border border-slate-800 p-4 rounded-2xl space-y-3">
                      <div className="flex items-center justify-between text-xs font-bold text-slate-400 border-b border-slate-900 pb-2">
                        <span>Question #{idx + 1} (Bank ID: {q.id})</span>
                        <span className="bg-slate-900 text-blue-300 px-2 py-0.5 rounded font-mono text-[10px]">
                          {q.subject}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-white leading-relaxed">{q.q}</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {q.opts.map((opt, optIdx) => (
                          <div
                            key={optIdx}
                            className={`p-2 rounded-xl border ${
                              optIdx === q.ans
                                ? 'bg-emerald-950/80 border-emerald-700 text-emerald-200 font-bold'
                                : 'bg-slate-900 border-slate-800 text-slate-300'
                            }`}
                          >
                            <span className="font-bold mr-1.5">{String.fromCharCode(65 + optIdx)}.</span>
                            <span>{opt}</span>
                            {optIdx === q.ans && (
                              <span className="text-[10px] text-emerald-400 font-extrabold ml-2">✓ Correct</span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
              </div>

              <div className="pt-2 border-t border-slate-800 flex justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => setPreviewUnitTest(null)}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs px-5 py-2.5 rounded-xl"
                >
                  Close Preview
                </button>
              </div>
            </div>
          </div>
        )}
        {/* Modal 5: Create Test from PDF / Document */}
        {isPdfModalOpen && (
          <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-50 flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-2xl w-full p-6 sm:p-8 space-y-6 shadow-2xl relative my-8 max-h-[90vh] flex flex-col">
              <button
                onClick={() => {
                  setIsPdfModalOpen(false);
                  setParsedTestData(null);
                  setParseError(null);
                }}
                className="absolute top-5 right-5 text-slate-500 hover:text-slate-300 transition"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Header */}
              <div className="flex items-center gap-3 border-b border-slate-800 pb-4 shrink-0">
                <div className="w-12 h-12 rounded-2xl bg-emerald-950 border border-emerald-800 text-emerald-400 flex items-center justify-center shrink-0">
                  <Sparkles className="w-6 h-6 animate-pulse" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xl font-black text-white">Create Test from PDF / Question Paper</h3>
                    <span className="bg-emerald-950 text-emerald-300 border border-emerald-800 text-[10px] px-2.5 py-0.5 rounded-full font-bold">
                      Gemini AI
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Upload test paper PDF, document, or paste questions text. AI automatically extracts MCQs, options & answers into Test Library.
                  </p>
                </div>
              </div>

              {!parsedTestData ? (
                <div className="space-y-5 overflow-y-auto pr-1">
                  {/* Folder Target Selection */}
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      Select Destination Test Library Folder <span className="text-red-400">*</span>
                    </label>
                    <select
                      value={targetFolderForPdf}
                      onChange={(e) => setTargetFolderForPdf(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                    >
                      {folders.map((f) => (
                        <option key={f.id} value={f.id}>
                          📁 {f.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Input Mode Selector */}
                  <div className="flex items-center gap-2 bg-slate-950 p-1 rounded-xl border border-slate-800">
                    <button
                      type="button"
                      onClick={() => setPdfInputMode('upload')}
                      className={`flex-1 py-2 text-xs font-bold rounded-lg transition ${
                        pdfInputMode === 'upload' ? 'bg-emerald-600 text-white shadow' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      📎 Upload PDF / Document File
                    </button>
                    <button
                      type="button"
                      onClick={() => setPdfInputMode('text')}
                      className={`flex-1 py-2 text-xs font-bold rounded-lg transition ${
                        pdfInputMode === 'text' ? 'bg-emerald-600 text-white shadow' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      📝 Paste Text Questions
                    </button>
                  </div>

                  {pdfInputMode === 'upload' ? (
                    <div className="border-2 border-dashed border-slate-800 hover:border-emerald-500/50 rounded-2xl p-6 text-center space-y-3 bg-slate-950/50 transition">
                      <input
                        type="file"
                        accept=".pdf,.txt,.docx,image/*"
                        onChange={handlePdfFileUpload}
                        className="hidden"
                        id="pdf-test-file-input"
                      />
                      <label htmlFor="pdf-test-file-input" className="cursor-pointer block space-y-2">
                        <div className="w-12 h-12 rounded-full bg-slate-900 border border-slate-800 text-emerald-400 mx-auto flex items-center justify-center">
                          <FileDown className="w-6 h-6" />
                        </div>
                        <p className="text-xs font-bold text-white">Click to Upload or Drag & Drop PDF Question Paper</p>
                        <p className="text-[11px] text-slate-500">Supports PDF, TXT, DOCX files up to 25MB</p>
                      </label>

                      {pdfFile && (
                        <div className="bg-emerald-950/60 border border-emerald-800 rounded-xl p-3 text-xs text-emerald-300 flex items-center justify-between">
                          <span className="font-semibold truncate">📄 {pdfFile.name}</span>
                          <span className="text-[10px] text-emerald-400 font-mono">{(pdfFile.size / 1024).toFixed(1)} KB</span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1.5">
                        Paste Test Questions Text
                      </label>
                      <textarea
                        rows={8}
                        value={pdfTextContent}
                        onChange={(e) => setPdfTextContent(e.target.value)}
                        placeholder="Example format:
1. What is the SI unit of electric current?
A) Volt
B) Ampere
C) Ohm
D) Joule
Answer: B

2. Force is equal to mass multiplied by...?
A) Speed
B) Acceleration
C) Time
D) Distance
Answer: B"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500 font-mono leading-relaxed"
                      />
                    </div>
                  )}

                  {parseError && (
                    <div className="bg-red-950/80 border border-red-800 text-red-300 p-3 rounded-xl text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{parseError}</span>
                    </div>
                  )}

                  <div className="pt-2 flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setIsPdfModalOpen(false)}
                      className="bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold px-4 py-2.5 rounded-xl"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={isParsingPdf}
                      onClick={handleParsePdf}
                      className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs px-6 py-2.5 rounded-xl transition shadow-lg shadow-emerald-950/50 flex items-center gap-2"
                    >
                      {isParsingPdf ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>AI Extracting Questions...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          <span>Extract Questions with AI</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                /* Step 2: Review Extracted Questions & Save */
                <div className="space-y-5 overflow-y-auto pr-1 flex-1">
                  <div className="bg-emerald-950/40 border border-emerald-800/80 p-4 rounded-2xl space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest">
                        AI Extracted Test Summary
                      </span>
                      <span className="bg-emerald-900 text-emerald-200 border border-emerald-700 text-[10px] px-2.5 py-0.5 rounded-full font-bold">
                        {parsedTestData.questions.length} Questions Detected
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 mb-1">Test Title</label>
                        <input
                          type="text"
                          value={parsedTestData.testTitle}
                          onChange={(e) => setParsedTestData({ ...parsedTestData, testTitle: e.target.value })}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white font-bold"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 mb-1">Subject</label>
                        <select
                          value={parsedTestData.subject}
                          onChange={(e) => setParsedTestData({ ...parsedTestData, subject: e.target.value as any })}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white"
                        >
                          <option value="Physics">Physics</option>
                          <option value="Chemistry">Chemistry</option>
                          <option value="Botany">Botany</option>
                          <option value="Zoology">Zoology</option>
                          <option value="Full Mock">Full Mock</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 mb-1">Time Limit (Mins)</label>
                        <input
                          type="number"
                          min="5"
                          max="300"
                          value={parsedTestData.timeLimitMinutes}
                          onChange={(e) => setParsedTestData({ ...parsedTestData, timeLimitMinutes: Number(e.target.value) || 30 })}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                        Review Questions ({selectedPdfQuestions.filter(Boolean).length} Selected)
                      </h4>
                      <button
                        type="button"
                        onClick={() => {
                          const allSel = selectedPdfQuestions.every(Boolean);
                          setSelectedPdfQuestions(selectedPdfQuestions.map(() => !allSel));
                        }}
                        className="text-xs font-bold text-blue-400 hover:text-blue-300"
                      >
                        {selectedPdfQuestions.every(Boolean) ? 'Deselect All' : 'Select All'}
                      </button>
                    </div>

                    <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                      {parsedTestData.questions.map((qItem, idx) => (
                        <div
                          key={idx}
                          className={`p-3.5 rounded-2xl border text-xs space-y-2 transition ${
                            selectedPdfQuestions[idx] ? 'bg-slate-950 border-slate-800' : 'bg-slate-950/40 border-slate-900 opacity-60'
                          }`}
                        >
                          <div className="flex items-start gap-2">
                            <input
                              type="checkbox"
                              checked={selectedPdfQuestions[idx] || false}
                              onChange={() => {
                                const next = [...selectedPdfQuestions];
                                next[idx] = !next[idx];
                                setSelectedPdfQuestions(next);
                              }}
                              className="mt-1 rounded text-emerald-500 focus:ring-0"
                            />
                            <div className="flex-1 space-y-1">
                              <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
                                <span>Q{idx + 1}.</span>
                                <span className="text-[10px] text-emerald-400">Correct Answer: Option {String.fromCharCode(65 + qItem.ans)}</span>
                              </div>
                              <input
                                type="text"
                                value={qItem.q}
                                onChange={(e) => {
                                  const updated = [...parsedTestData.questions];
                                  updated[idx].q = e.target.value;
                                  setParsedTestData({ ...parsedTestData, questions: updated });
                                }}
                                className="w-full bg-slate-900 border border-slate-800 rounded px-2.5 py-1 text-xs text-white"
                              />

                              <div className="grid grid-cols-2 gap-1.5 pt-1">
                                {qItem.opts.map((opt, optIdx) => (
                                  <div
                                    key={optIdx}
                                    onClick={() => {
                                      const updated = [...parsedTestData.questions];
                                      updated[idx].ans = optIdx;
                                      setParsedTestData({ ...parsedTestData, questions: updated });
                                    }}
                                    className={`p-1.5 rounded-lg border text-[11px] cursor-pointer flex items-center justify-between transition ${
                                      optIdx === qItem.ans
                                        ? 'bg-emerald-950 border-emerald-600 text-emerald-200 font-bold'
                                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                                    }`}
                                  >
                                    <span>{String.fromCharCode(65 + optIdx)}. {opt}</span>
                                    {optIdx === qItem.ans && <Check className="w-3 h-3 text-emerald-400" />}
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-800 flex justify-between items-center">
                    <button
                      type="button"
                      onClick={() => setParsedTestData(null)}
                      className="bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold px-4 py-2.5 rounded-xl"
                    >
                      ← Back to File Input
                    </button>
                    <button
                      type="button"
                      disabled={isSavingPdfTest}
                      onClick={handleSavePdfTestToLibrary}
                      className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs px-6 py-2.5 rounded-xl shadow-lg shadow-emerald-950/50 flex items-center gap-2"
                    >
                      {isSavingPdfTest ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Saving to Library...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Save Test to Library</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Modal 6: In-App Delete Folder Confirmation */}
        {deletingFolder && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl relative">
              <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
                <div className="w-10 h-10 rounded-xl bg-red-950 border border-red-800 text-red-400 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Delete Test Folder?</h3>
                  <p className="text-xs text-slate-400">This action cannot be undone.</p>
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2 text-xs">
                <p className="text-slate-300">
                  Are you sure you want to delete <strong className="text-white">"{deletingFolder.name}"</strong>?
                </p>
                <p className="text-slate-400 text-[11px]">
                  All unit tests and created practice sets stored inside this folder will also be permanently deleted.
                </p>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={isDeletingLoading}
                  onClick={() => setDeletingFolder(null)}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold px-4 py-2.5 rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDeletingLoading}
                  onClick={handleConfirmDeleteFolder}
                  className="bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-bold text-xs px-5 py-2.5 rounded-xl transition shadow-lg shadow-red-950/50 flex items-center gap-2"
                >
                  {isDeletingLoading ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Deleting Folder...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Folder</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal 7: In-App Delete Unit Test Confirmation */}
        {deletingUnitTest && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl relative">
              <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
                <div className="w-10 h-10 rounded-xl bg-red-950 border border-red-800 text-red-400 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Delete Unit Test?</h3>
                  <p className="text-xs text-slate-400">Permanent removal from library.</p>
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2 text-xs">
                <p className="text-slate-300">
                  Are you sure you want to delete <strong className="text-white">"{deletingUnitTest.unitName}"</strong> ({deletingUnitTest.totalQuestions} questions)?
                </p>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={isDeletingLoading}
                  onClick={() => setDeletingUnitTest(null)}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold px-4 py-2.5 rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDeletingLoading}
                  onClick={handleConfirmDeleteUnitTest}
                  className="bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-bold text-xs px-5 py-2.5 rounded-xl transition shadow-lg shadow-red-950/50 flex items-center gap-2"
                >
                  {isDeletingLoading ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Deleting Test...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Test</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Global Toast Notification */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 max-w-sm">
            <div
              className={`p-4 rounded-2xl border shadow-2xl flex items-center gap-3 text-xs font-bold transition-all transform animate-in fade-in slide-in-from-bottom-3 ${
                toastMessage.type === 'success'
                  ? 'bg-emerald-950 border-emerald-700 text-emerald-200'
                  : toastMessage.type === 'error'
                  ? 'bg-red-950 border-red-700 text-red-200'
                  : 'bg-blue-950 border-blue-700 text-blue-200'
              }`}
            >
              {toastMessage.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
              {toastMessage.type === 'error' && <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />}
              {toastMessage.type === 'info' && <Sparkles className="w-4 h-4 text-blue-400 shrink-0" />}
              <span className="flex-1">{toastMessage.text}</span>
              <button
                onClick={() => setToastMessage(null)}
                className="opacity-70 hover:opacity-100 p-0.5 ml-1 text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
