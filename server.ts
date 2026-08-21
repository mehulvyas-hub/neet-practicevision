import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import { questionsData, allBuiltInQuestions, unitPyqQuestions } from './src/data/questions';
import {
  TestCode,
  StudentResult,
  SectionScore,
  SubjectType,
  LiveSessionData,
  ChatMessage,
  TestFolder,
  UnitTest,
  Question,
} from './src/types';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '25mb' }));

const TEACHER_TOKEN = 'ghost-teacher-auth-secret-session-998877';
const STORE_FILE = path.join(process.cwd(), 'data_store.json');

// Real-time SSE streams for live camera feed
const sseTeacherClients = new Map<symbol, express.Response>();

interface DataStoreSchema {
  testCodes: TestCode[];
  studentResults: StudentResult[];
  liveSessions?: LiveSessionData[];
  folders?: TestFolder[];
  unitTests?: UnitTest[];
  customQuestions?: Question[];
}

const customQuestionsMap = new Map<number, Question>();

function getAllQuestions(): Question[] {
  const customArr = Array.from(customQuestionsMap.values());
  return [...allBuiltInQuestions, ...customArr];
}

function parseTextQuestionsLocally(text: string) {
  const lines = text.split('\n');
  const questions: Array<{ q: string; opts: string[]; ans: number; subject: string }> = [];
  let currentQ: string = '';
  let currentOpts: string[] = [];
  let currentAns: number = 0;

  lines.forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed) return;

    if (/^(Q?\d+[\.\:\)]|\d+\s)/i.test(trimmed) && (currentOpts.length >= 2 || currentQ)) {
      if (currentQ) {
        while (currentOpts.length < 4) currentOpts.push(`Option ${String.fromCharCode(65 + currentOpts.length)}`);
        questions.push({ q: currentQ, opts: currentOpts.slice(0, 4), ans: currentAns, subject: 'Physics' });
      }
      currentQ = trimmed.replace(/^(Q?\d+[\.\:\)]|\d+\s)/i, '').trim();
      currentOpts = [];
      currentAns = 0;
    } else if (/^[A-D][\.\:\)]/i.test(trimmed)) {
      currentOpts.push(trimmed.replace(/^[A-D][\.\:\)]/i, '').trim());
    } else if (/^Ans(wer)?:?\s*([A-D])/i.test(trimmed)) {
      const match = trimmed.match(/^Ans(wer)?:?\s*([A-D])/i);
      if (match && match[2]) {
        const charCode = match[2].toUpperCase().charCodeAt(0);
        currentAns = charCode - 65;
      }
    } else if (!currentQ) {
      currentQ = trimmed;
    } else if (currentOpts.length === 0) {
      currentQ += ' ' + trimmed;
    }
  });

  if (currentQ) {
    while (currentOpts.length < 4) currentOpts.push(`Option ${String.fromCharCode(65 + currentOpts.length)}`);
    questions.push({ q: currentQ, opts: currentOpts.slice(0, 4), ans: currentAns, subject: 'Physics' });
  }

  return {
    testTitle: 'Parsed Question Paper Test',
    subject: 'Physics',
    timeLimitMinutes: 30,
    questions,
  };
}

function loadDataStore(): {
  codes: Map<string, TestCode>;
  results: StudentResult[];
  liveSessions: Map<string, LiveSessionData>;
  folders: Map<string, TestFolder>;
  unitTests: Map<string, UnitTest>;
} {
  const foldersMap = new Map<string, TestFolder>();
  const unitTestsMap = new Map<string, UnitTest>();

  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf-8');
      const parsed: DataStoreSchema = JSON.parse(raw);
      const codeMap = new Map<string, TestCode>();
      if (Array.isArray(parsed.testCodes)) {
        parsed.testCodes.forEach((c) => codeMap.set(c.code, c));
      }
      const results = Array.isArray(parsed.studentResults) ? parsed.studentResults : [];
      const liveMap = new Map<string, LiveSessionData>();
      if (Array.isArray(parsed.liveSessions)) {
        parsed.liveSessions.forEach((ls) => liveMap.set(ls.code, ls));
      }

      if (Array.isArray(parsed.folders)) {
        parsed.folders.forEach((f) => foldersMap.set(f.id, f));
      }

      if (Array.isArray(parsed.unitTests)) {
        parsed.unitTests.forEach((u) => unitTestsMap.set(u.id, u));
      }

      if (Array.isArray(parsed.customQuestions)) {
        parsed.customQuestions.forEach((q) => customQuestionsMap.set(q.id, q));
      }

      return { codes: codeMap, results, liveSessions: liveMap, folders: foldersMap, unitTests: unitTestsMap };
    }
  } catch (err) {
    console.error('Failed to load persistent data_store.json:', err);
  }

  return {
    codes: new Map<string, TestCode>(),
    results: [],
    liveSessions: new Map<string, LiveSessionData>(),
    folders: foldersMap,
    unitTests: unitTestsMap,
  };
}

const initialStore = loadDataStore();
const testCodes: Map<string, TestCode> = initialStore.codes;
const studentResults: StudentResult[] = initialStore.results;
const liveSessions: Map<string, LiveSessionData> = initialStore.liveSessions;
const testFolders: Map<string, TestFolder> = initialStore.folders;
const unitTests: Map<string, UnitTest> = initialStore.unitTests;

// Auto-seed default standard test folders and unit tests if not present
let shouldSaveInitial = false;

if (!testFolders.has('folder_full_mocks')) {
  testFolders.set('folder_full_mocks', {
    id: 'folder_full_mocks',
    name: 'NEET Full Length Mocks',
    description: 'Comprehensive 180-Question All-India NEET Pattern Mock Exams (720 Marks, 3 Hours)',
    createdAt: '2026-08-15T00:00:00.000Z',
  });
  shouldSaveInitial = true;
}

if (!testFolders.has('folder_unit_pyq')) {
  testFolders.set('folder_unit_pyq', {
    id: 'folder_unit_pyq',
    name: '11th NEET CT PYQ Tests',
    description: 'PYQ Year-Tagged Practice Tests (2020-2026) for Physics, Chemistry, Botany & Zoology',
    createdAt: '2026-08-15T00:00:00.000Z',
  });
  shouldSaveInitial = true;
}

// 1. Standard Mock (Questions 1 to 180)
if (!unitTests.has('unit_mock_standard_180')) {
  unitTests.set('unit_mock_standard_180', {
    id: 'unit_mock_standard_180',
    folderId: 'folder_full_mocks',
    unitName: 'NEET Comprehensive Mock Exam (180 Qs)',
    subject: 'Full Mock',
    timeLimitMinutes: 180,
    totalQuestions: 180,
    questionIds: questionsData.map((q) => q.id),
    description: 'Standard 180-Question NEET Mock Exam with equal Physics, Chemistry, Botany, and Zoology weightage',
    createdAt: '2026-08-15T00:00:00.000Z',
  });
  shouldSaveInitial = true;
}

// 2. Unit PYQ Test (Complete 180 Questions)
if (!unitTests.has('unit_pyq_test_180')) {
  unitTests.set('unit_pyq_test_180', {
    id: 'unit_pyq_test_180',
    folderId: 'folder_unit_pyq',
    unitName: 'Unit PYQ Test (180 Qs)',
    subject: 'Full Mock',
    timeLimitMinutes: 180,
    totalQuestions: 180,
    questionIds: unitPyqQuestions.map((q) => q.id),
    description: 'Complete 180-Question Unit PYQ Test with Year Tags (2020-2026) across Physics, Chemistry, Botany & Zoology',
    createdAt: '2026-08-15T00:00:00.000Z',
  });
  shouldSaveInitial = true;
}

// 3. Physics Unit PYQ Test (45 Qs)
if (!unitTests.has('unit_pyq_phy_45')) {
  unitTests.set('unit_pyq_phy_45', {
    id: 'unit_pyq_phy_45',
    folderId: 'folder_unit_pyq',
    unitName: 'Unit PYQ Test - Physics (45 Qs)',
    subject: 'Physics',
    timeLimitMinutes: 45,
    totalQuestions: 45,
    questionIds: unitPyqQuestions.filter((q) => q.subject === 'Physics').map((q) => q.id),
    description: 'Physics PYQ (2020-2024): Units, Dimensions, Vectors & Calculus, Errors in Measurement',
    createdAt: '2026-08-15T00:00:00.000Z',
  });
  shouldSaveInitial = true;
}

// 4. Chemistry Unit PYQ Test (45 Qs)
if (!unitTests.has('unit_pyq_chem_45')) {
  unitTests.set('unit_pyq_chem_45', {
    id: 'unit_pyq_chem_45',
    folderId: 'folder_unit_pyq',
    unitName: 'Unit PYQ Test - Chemistry (45 Qs)',
    subject: 'Chemistry',
    timeLimitMinutes: 45,
    totalQuestions: 45,
    questionIds: unitPyqQuestions.filter((q) => q.subject === 'Chemistry').map((q) => q.id),
    description: 'Chemistry PYQ (2020-2026): Periodic Properties, Chemical Bonding, IUPAC Nomenclature & Mole Concept',
    createdAt: '2026-08-15T00:00:00.000Z',
  });
  shouldSaveInitial = true;
}

// 5. Botany Unit PYQ Test (45 Qs)
if (!unitTests.has('unit_pyq_bot_45')) {
  unitTests.set('unit_pyq_bot_45', {
    id: 'unit_pyq_bot_45',
    folderId: 'folder_unit_pyq',
    unitName: 'Unit PYQ Test - Botany (45 Qs)',
    subject: 'Botany',
    timeLimitMinutes: 45,
    totalQuestions: 45,
    questionIds: unitPyqQuestions.filter((q) => q.subject === 'Botany').map((q) => q.id),
    description: 'Botany PYQ (2020-2026): The Living World & Biological Classification (Monera, Fungi, Viruses)',
    createdAt: '2026-08-15T00:00:00.000Z',
  });
  shouldSaveInitial = true;
}

// 6. Zoology Unit PYQ Test (45 Qs)
if (!unitTests.has('unit_pyq_zoo_45')) {
  unitTests.set('unit_pyq_zoo_45', {
    id: 'unit_pyq_zoo_45',
    folderId: 'folder_unit_pyq',
    unitName: 'Unit PYQ Test - Zoology (45 Qs)',
    subject: 'Zoology',
    timeLimitMinutes: 45,
    totalQuestions: 45,
    questionIds: unitPyqQuestions.filter((q) => q.subject === 'Zoology').map((q) => q.id),
    description: 'Zoology PYQ (2020-2026): Structural Organisation in Animals (Epithelial & Connective Tissues, Cockroach, Frog)',
    createdAt: '2026-08-15T00:00:00.000Z',
  });
  shouldSaveInitial = true;
}

if (shouldSaveInitial) {
  saveDataStore();
}


function saveDataStore() {
  try {
    const payload: DataStoreSchema = {
      testCodes: Array.from(testCodes.values()),
      studentResults,
      liveSessions: Array.from(liveSessions.values()),
      folders: Array.from(testFolders.values()),
      unitTests: Array.from(unitTests.values()),
      customQuestions: Array.from(customQuestionsMap.values()),
    };
    fs.writeFileSync(STORE_FILE, JSON.stringify(payload, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to save data_store.json:', err);
  }
}

// Helper to generate a clean, random unique test code
function generateUniqueCode(prefix = 'NEET'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let rand = '';
  for (let i = 0; i < 6; i++) {
    rand += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `${prefix}-${rand}`;
}

// ---------------- API ROUTES ----------------

// Teacher Login Endpoint
app.post('/api/teacher/login', (req, res) => {
  const { username, password } = req.body || {};
  if (username === 'Ghost' && password === '@Ghost123') {
    res.json({ success: true, token: TEACHER_TOKEN });
  } else {
    res.status(401).json({ success: false, message: 'Invalid Username or Password' });
  }
});

// Middleware to verify teacher token
function verifyTeacherAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  const token = req.headers['x-teacher-token'] || req.headers.authorization?.replace('Bearer ', '');
  if (token === TEACHER_TOKEN) {
    next();
  } else {
    res.status(403).json({ error: 'Unauthorized teacher access' });
  }
}

// Teacher Endpoint: Get Folders and Unit Tests
app.get('/api/teacher/folders', verifyTeacherAuth, (req, res) => {
  const foldersList = Array.from(testFolders.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const unitTestsList = Array.from(unitTests.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  res.json({ success: true, folders: foldersList, unitTests: unitTestsList });
});

// Teacher Endpoint: Create Folder
app.post('/api/teacher/folders/create', verifyTeacherAuth, (req, res) => {
  const { name, description } = req.body || {};
  const cleanName = (name || '').trim();
  if (!cleanName) {
    return res.status(400).json({ error: 'Folder Name is required.' });
  }

  const folder: TestFolder = {
    id: `folder_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    name: cleanName,
    description: (description || '').trim(),
    createdAt: new Date().toISOString(),
  };

  testFolders.set(folder.id, folder);
  saveDataStore();
  res.json({ success: true, folder });
});

// Teacher Endpoint: Delete Folder
app.post('/api/teacher/folders/delete', verifyTeacherAuth, (req, res) => {
  const { folderId } = req.body || {};
  if (testFolders.has(folderId)) {
    testFolders.delete(folderId);

    // Delete associated unit tests
    for (const [utId, ut] of unitTests.entries()) {
      if (ut.folderId === folderId) {
        unitTests.delete(utId);
      }
    }

    saveDataStore();
    res.json({ success: true, message: 'Folder and associated unit tests deleted.' });
  } else {
    res.status(404).json({ error: 'Folder not found.' });
  }
});

// Teacher Endpoint: Create/Save Unit Test
app.post('/api/teacher/unit-tests/create', verifyTeacherAuth, (req, res) => {
  const { folderId, unitName, subject = 'Full Mock', timeLimitMinutes = 30, questionIds = [], description = '' } = req.body || {};
  const cleanName = (unitName || '').trim();
  if (!cleanName || !folderId) {
    return res.status(400).json({ error: 'Folder ID and Unit Name are required.' });
  }

  const selectedIds: number[] = Array.isArray(questionIds) && questionIds.length > 0
    ? questionIds
    : questionsData.map((q) => q.id);

  const unitTestRecord: UnitTest = {
    id: `unit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    folderId,
    unitName: cleanName,
    subject,
    timeLimitMinutes: Math.max(5, Number(timeLimitMinutes) || 30),
    totalQuestions: selectedIds.length,
    questionIds: selectedIds,
    description: (description || '').trim(),
    createdAt: new Date().toISOString(),
  };

  unitTests.set(unitTestRecord.id, unitTestRecord);
  saveDataStore();
  res.json({ success: true, unitTest: unitTestRecord });
});

// Teacher Endpoint: Delete Unit Test
app.post('/api/teacher/unit-tests/delete', verifyTeacherAuth, (req, res) => {
  const { unitTestId } = req.body || {};
  if (unitTests.has(unitTestId)) {
    unitTests.delete(unitTestId);
    saveDataStore();
    res.json({ success: true, message: 'Unit Test deleted.' });
  } else {
    res.status(404).json({ error: 'Unit Test not found.' });
  }
});

// Question Bank endpoint for teacher
app.get('/api/questions/bank', (req, res) => {
  res.json({ success: true, questions: getAllQuestions() });
});

// Teacher Endpoint: Parse Test Questions from PDF or raw text using Gemini AI
app.post('/api/teacher/parse-pdf-test', verifyTeacherAuth, async (req, res) => {
  try {
    const { textContent, pdfBase64, fileName } = req.body || {};

    if (!textContent && !pdfBase64) {
      return res.status(400).json({ error: 'Please provide test text or upload a PDF/document file.' });
    }

    let contentsPayload: any;

    if (pdfBase64) {
      const cleanBase64 = pdfBase64.replace(/^data:[^;]+;base64,/, '');
      contentsPayload = {
        parts: [
          {
            inlineData: {
              mimeType: 'application/pdf',
              data: cleanBase64,
            },
          },
          {
            text: `You are an AI exam paper digitizer for NEET and competitive school exams.
Analyze this PDF test document. Extract all Multiple Choice Questions (MCQs), their options (A, B, C, D), correct answers (index 0 for A, 1 for B, 2 for C, 3 for D), subject (Physics, Chemistry, Botany, Zoology, or Full Mock), and suggested test title.
Return JSON matching the schema.`,
          },
        ],
      };
    } else {
      contentsPayload = `You are an AI exam paper digitizer for NEET and competitive school exams.
Analyze the following test paper text:
---
${(textContent || '').substring(0, 30000)}
---
Extract all Multiple Choice Questions (MCQs), their 4 options, correct answers (0 for A, 1 for B, 2 for C, 3 for D; if correct answer is not explicitly stated, logically deduce the correct answer), subject category (Physics, Chemistry, Botany, Zoology, or Full Mock), and suggested test title.
Return JSON matching schema.`;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.6-flash',
      contents: contentsPayload,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            testTitle: { type: Type.STRING },
            subject: { type: Type.STRING },
            timeLimitMinutes: { type: Type.INTEGER },
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  q: { type: Type.STRING },
                  opts: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  ans: { type: Type.INTEGER },
                  subject: { type: Type.STRING },
                },
                required: ['q', 'opts', 'ans'],
              },
            },
          },
          required: ['testTitle', 'questions'],
        },
      },
    });

    const parsedJson = JSON.parse(response.text || '{}');
    res.json({ success: true, result: parsedJson });
  } catch (error: any) {
    console.error('Failed to parse PDF with Gemini:', error);
    // Fallback: local regex text parser
    const fallbackResult = parseTextQuestionsLocally(req.body?.textContent || '');
    res.json({ success: true, result: fallbackResult, fallbackUsed: true });
  }
});

// Teacher Endpoint: Save PDF / Extracted Test into Test Library
app.post('/api/teacher/unit-tests/create-from-pdf', verifyTeacherAuth, (req, res) => {
  const { folderId, unitName, subject = 'Full Mock', timeLimitMinutes = 30, description = '', questions: newQs = [] } = req.body || {};

  if (!folderId || !unitName) {
    return res.status(400).json({ error: 'Folder and Unit Name are required.' });
  }

  if (!Array.isArray(newQs) || newQs.length === 0) {
    return res.status(400).json({ error: 'At least 1 valid question is required.' });
  }

  const allCurrent = getAllQuestions();
  let maxId = 180;
  allCurrent.forEach((q) => {
    if (typeof q.id === 'number' && q.id > maxId) {
      maxId = q.id;
    }
  });

  const createdQuestionIds: number[] = [];

  newQs.forEach((item: any, idx: number) => {
    maxId++;
    const newQ: Question = {
      id: maxId,
      subject: (item.subject || subject || 'Physics') as SubjectType,
      q: (item.q || `Question ${idx + 1}`).trim(),
      opts: Array.isArray(item.opts) && item.opts.length === 4 ? item.opts : ['Option A', 'Option B', 'Option C', 'Option D'],
      ans: typeof item.ans === 'number' && item.ans >= 0 && item.ans <= 3 ? item.ans : 0,
    };

    customQuestionsMap.set(newQ.id, newQ);
    createdQuestionIds.push(newQ.id);
  });

  const unitTestRecord: UnitTest = {
    id: `unit_pdf_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    folderId,
    unitName: unitName.trim(),
    subject,
    timeLimitMinutes: Math.max(5, Number(timeLimitMinutes) || 30),
    totalQuestions: createdQuestionIds.length,
    questionIds: createdQuestionIds,
    description: (description || 'Imported from PDF/Question Paper').trim(),
    createdAt: new Date().toISOString(),
  };

  unitTests.set(unitTestRecord.id, unitTestRecord);
  saveDataStore();

  res.json({
    success: true,
    unitTest: unitTestRecord,
    addedQuestionsCount: createdQuestionIds.length,
  });
});

// Teacher Endpoint: Generate Unique Code(s)
app.post('/api/teacher/codes/generate', verifyTeacherAuth, (req, res) => {
  const { count = 1, customPrefix = 'NEET', unitTestId, assignedStudentName, studentName } = req.body || {};
  const generated: TestCode[] = [];
  const numToGen = Math.min(Math.max(1, Number(count) || 1), 50);

  let targetUnitTest: UnitTest | undefined;
  if (unitTestId && unitTests.has(unitTestId)) {
    targetUnitTest = unitTests.get(unitTestId);
  }

  const assignedName = (assignedStudentName || studentName || '').trim();

  for (let i = 0; i < numToGen; i++) {
    let newCode = generateUniqueCode(customPrefix);
    while (testCodes.has(newCode)) {
      newCode = generateUniqueCode(customPrefix);
    }
    const item: TestCode = {
      code: newCode,
      createdAt: new Date().toISOString(),
      status: 'active',
      folderId: targetUnitTest?.folderId,
      unitTestId: targetUnitTest?.id,
      unitTestTitle: targetUnitTest?.unitName,
      assignedStudentName: assignedName || undefined,
    };
    testCodes.set(newCode, item);
    generated.push(item);
  }

  saveDataStore();
  res.json({ success: true, codes: generated });
});

// Teacher Endpoint: List all codes
app.get('/api/teacher/codes', verifyTeacherAuth, (req, res) => {
  const list = Array.from(testCodes.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  res.json({ success: true, codes: list });
});

// Teacher Endpoint: Revoke a code
app.post('/api/teacher/codes/revoke', verifyTeacherAuth, (req, res) => {
  const { code } = req.body || {};
  const cleanCode = (code || '').trim().toUpperCase();
  if (testCodes.has(cleanCode)) {
    const item = testCodes.get(cleanCode)!;
    item.status = 'revoked';
    testCodes.set(cleanCode, item);

    // If there's an active live session for this code, update its status to idle/revoked
    if (liveSessions.has(cleanCode)) {
      const ls = liveSessions.get(cleanCode)!;
      ls.status = 'idle';
      liveSessions.set(cleanCode, ls);
    }

    saveDataStore();
    res.json({ success: true, message: `Access Code ${cleanCode} has been revoked.` });
  } else {
    res.status(404).json({ error: 'Code not found' });
  }
});

// Teacher Endpoint: Delete a code permanently
app.post('/api/teacher/codes/delete', verifyTeacherAuth, (req, res) => {
  const { code } = req.body || {};
  const cleanCode = (code || '').trim().toUpperCase();
  if (testCodes.has(cleanCode)) {
    testCodes.delete(cleanCode);
    if (liveSessions.has(cleanCode)) {
      liveSessions.delete(cleanCode);
    }
    saveDataStore();
    res.json({ success: true, message: `Access Code ${cleanCode} has been deleted.` });
  } else {
    res.status(404).json({ error: 'Code not found' });
  }
});

// Teacher Endpoint: Reactivate/Reset a code so it can be used for a test attempt again
app.post('/api/teacher/codes/reactivate', verifyTeacherAuth, (req, res) => {
  const { code } = req.body || {};
  const cleanCode = (code || '').trim().toUpperCase();
  if (testCodes.has(cleanCode)) {
    const item = testCodes.get(cleanCode)!;
    item.status = 'active';
    testCodes.set(cleanCode, item);
    saveDataStore();
    res.json({ success: true, message: `Access Code ${cleanCode} has been reactivated.` });
  } else {
    res.status(404).json({ error: 'Code not found' });
  }
});

// Teacher Endpoint: View student performance results
app.get('/api/teacher/results', verifyTeacherAuth, (req, res) => {
  res.json({ success: true, results: studentResults });
});

// Teacher Endpoint: View live student test performance and question progress
app.get('/api/teacher/live-sessions', verifyTeacherAuth, (req, res) => {
  const now = Date.now();
  const list = Array.from(liveSessions.values()).map((session) => {
    const diffSec = (now - new Date(session.lastActiveAt).getTime()) / 1000;
    if (session.status === 'active' && diffSec > 20) {
      return { ...session, status: 'idle' as const };
    }
    return session;
  });

  list.sort((a, b) => new Date(b.lastActiveAt).getTime() - new Date(a.lastActiveAt).getTime());
  res.json({ success: true, liveSessions: list });
});

// Teacher Endpoint: Real-time SSE Live Camera Feed Stream
app.get('/api/teacher/camera-feed', (req, res) => {
  const token = (req.query.token as string) || (req.headers['x-teacher-token'] as string);
  if (token !== TEACHER_TOKEN) {
    return res.status(403).json({ error: 'Unauthorized teacher access' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const clientId = Symbol();
  sseTeacherClients.set(clientId, res);

  res.write(`: connected\n\n`);

  req.on('close', () => {
    sseTeacherClients.delete(clientId);
  });
});

// Student Endpoint: High-FPS Camera Frame Stream (~12-15 FPS)
app.post('/api/test/camera-stream', (req, res) => {
  const { code, cameraFrame, cameraActive } = req.body || {};
  const cleanCode = (code || '').trim().toUpperCase();
  if (!cleanCode) return res.status(400).end();

  const session = liveSessions.get(cleanCode);
  if (session) {
    if (cameraFrame) session.cameraFrame = cameraFrame;
    session.cameraActive = Boolean(cameraActive);
    session.lastActiveAt = new Date().toISOString();
  }

  // Instantly broadcast frame via SSE to connected teacher dashboards for high-FPS video call feel
  if (cameraFrame && sseTeacherClients.size > 0) {
    const payload = `data: ${JSON.stringify({ code: cleanCode, cameraFrame, cameraActive: Boolean(cameraActive) })}\n\n`;
    for (const clientRes of sseTeacherClients.values()) {
      try {
        clientRes.write(payload);
      } catch (e) {
        // ignore socket errors
      }
    }
  }

  res.json({ ok: true });
});

// Student Endpoint: Live Progress Heartbeat & Question Position Telemetry
app.post('/api/test/progress', (req, res) => {
  const {
    code,
    studentName,
    currentQuestionIndex,
    currentQuestionId,
    currentSubject,
    answers,
    marked,
    visited,
    timeLeftSeconds,
    cameraActive,
    cameraFrame,
  } = req.body || {};

  const cleanCode = (code || '').trim().toUpperCase();
  if (!cleanCode) {
    return res.status(400).json({ error: 'Access Code is required for progress updates.' });
  }

  // Check if code was revoked or deleted by teacher
  const codeItem = testCodes.get(cleanCode);
  if (!codeItem) {
    return res.status(404).json({ error: 'This Access Code no longer exists.', revoked: true });
  }
  if (codeItem.status === 'revoked') {
    return res.status(403).json({ error: 'This Access Code has been revoked by your teacher.', revoked: true });
  }

  const existing = liveSessions.get(cleanCode);
  const now = new Date().toISOString();

  const answersArr: (number | null)[] = Array.isArray(answers) ? answers : [];
  const markedArr: boolean[] = Array.isArray(marked) ? marked : [];
  const visitedArr: boolean[] = Array.isArray(visited) ? visited : [];

  const answeredCount = answersArr.filter((a) => a !== null && a !== undefined).length;
  const markedCount = markedArr.filter(Boolean).length;
  const visitedCount = visitedArr.filter(Boolean).length;

  const chatMessages = existing?.chatMessages || [];

  const sessionData: LiveSessionData = {
    code: cleanCode,
    studentName: (studentName || existing?.studentName || 'Student').trim(),
    currentQuestionIndex: Number(currentQuestionIndex) || 0,
    currentQuestionId: Number(currentQuestionId) || 1,
    currentSubject: (currentSubject || 'Physics') as SubjectType,
    answeredCount,
    markedCount,
    visitedCount,
    totalQuestions: questionsData.length || 180,
    timeLeftSeconds: Number(timeLeftSeconds) || 0,
    startedAt: existing?.startedAt || now,
    lastActiveAt: now,
    status: 'active',
    answers: answersArr,
    marked: markedArr,
    visited: visitedArr,
    cameraActive: Boolean(cameraActive),
    cameraFrame: typeof cameraFrame === 'string' ? cameraFrame : existing?.cameraFrame,
    chatMessages,
  };

  liveSessions.set(cleanCode, sessionData);
  saveDataStore();
  res.json({ success: true, chatMessages });
});

// Endpoint: Send Proctor Chat Message (Student <-> Teacher)
app.post('/api/chat/send', (req, res) => {
  const { code, sender, senderName, text } = req.body || {};
  const cleanCode = (code || '').trim().toUpperCase();
  const cleanText = (text || '').trim();

  if (!cleanCode || !cleanText) {
    return res.status(400).json({ error: 'Access Code and text message are required.' });
  }

  let session = liveSessions.get(cleanCode);
  if (!session) {
    // create placeholder session if student sent message before heartbeat
    const now = new Date().toISOString();
    session = {
      code: cleanCode,
      studentName: sender === 'student' ? senderName || 'Student' : 'Student',
      currentQuestionIndex: 0,
      currentQuestionId: 1,
      currentSubject: 'Physics',
      answeredCount: 0,
      markedCount: 0,
      visitedCount: 0,
      totalQuestions: 180,
      timeLeftSeconds: 10800,
      startedAt: now,
      lastActiveAt: now,
      status: 'active',
      answers: [],
      marked: [],
      visited: [],
      chatMessages: [],
    };
  }

  if (!session.chatMessages) {
    session.chatMessages = [];
  }

  const msg: ChatMessage = {
    id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    sender: sender === 'teacher' ? 'teacher' : 'student',
    senderName: (senderName || (sender === 'teacher' ? 'Proctor' : session.studentName)).trim(),
    text: cleanText,
    timestamp: new Date().toISOString(),
  };

  session.chatMessages.push(msg);
  session.lastActiveAt = new Date().toISOString();
  liveSessions.set(cleanCode, session);
  saveDataStore();

  res.json({ success: true, message: msg, chatMessages: session.chatMessages });
});

// Student Endpoint: Validate Unique Code
app.post('/api/codes/validate', (req, res) => {
  const { code, studentName } = req.body || {};
  const cleanCode = (code || '').trim().toUpperCase();
  const cleanName = (studentName || '').trim();

  if (!cleanName) {
    return res.status(400).json({ valid: false, message: 'Student Name is required.' });
  }

  if (!testCodes.has(cleanCode)) {
    return res.status(404).json({
      valid: false,
      message: 'Invalid Access Code. Please enter a valid Access Code provided by your teacher.',
    });
  }

  const codeData = testCodes.get(cleanCode)!;

  if (codeData.status === 'revoked') {
    return res.status(400).json({
      valid: false,
      message: 'This Access Code has been revoked by the teacher.',
    });
  }

  if (codeData.status === 'used') {
    return res.status(400).json({
      valid: false,
      message: 'This Access Code has already been used and submitted. Ask your teacher to reactivate the code if you need to take the test again.',
    });
  }

  if (codeData.status === 'in_use') {
    const assigned = (codeData.assignedStudentName || '').toLowerCase();
    const current = cleanName.toLowerCase();
    if (assigned && assigned !== current) {
      return res.status(400).json({
        valid: false,
        message: `This Access Code is currently assigned to another student (${codeData.assignedStudentName}). Each code is 1-time active per student.`,
      });
    }
  }

  // Lock code to in_use and assign student name
  codeData.status = 'in_use';
  codeData.assignedStudentName = cleanName;
  testCodes.set(cleanCode, codeData);
  saveDataStore();

  const existingSession = liveSessions.get(cleanCode);

  // Retrieve assigned Unit Test details if code is tied to a unit test
  let unitTestObj: UnitTest | null = null;
  const allAvailableQuestions = getAllQuestions();
  let assignedQuestions: Question[] = allAvailableQuestions;

  if (codeData.unitTestId && unitTests.has(codeData.unitTestId)) {
    unitTestObj = unitTests.get(codeData.unitTestId)!;
    if (unitTestObj.questionIds && unitTestObj.questionIds.length > 0) {
      const qSet = new Set(unitTestObj.questionIds);
      const filtered = allAvailableQuestions.filter((q) => qSet.has(q.id));
      if (filtered.length > 0) {
        assignedQuestions = filtered;
      }
    }
  }

  res.json({
    valid: true,
    code: cleanCode,
    studentName: cleanName,
    unitTest: unitTestObj,
    assignedQuestions,
    existingSession: existingSession
      ? {
          currentQuestionIndex: existingSession.currentQuestionIndex,
          answers: existingSession.answers,
          marked: existingSession.marked,
          visited: existingSession.visited,
          timeLeftSeconds: existingSession.timeLeftSeconds,
          chatMessages: existingSession.chatMessages,
        }
      : null,
  });
});

// Student Endpoint: Invalidate Code if test backed out / abandoned
app.post('/api/codes/invalidate', (req, res) => {
  const { code } = req.body;
  const cleanCode = (code || '').trim().toUpperCase();
  if (testCodes.has(cleanCode)) {
    const item = testCodes.get(cleanCode)!;
    if (item.status === 'in_use') {
      item.status = 'used'; // Mark as used so student needs a new code to retest
      testCodes.set(cleanCode, item);
      saveDataStore();
    }
  }
  if (liveSessions.has(cleanCode)) {
    liveSessions.delete(cleanCode);
  }
  res.json({ success: true });
});

// Student Endpoint: Submit Test & Auto-Sync Result to Teacher Dashboard
app.post('/api/test/submit', (req, res) => {
  const { code, studentName, answers, timeTakenSeconds } = req.body || {};
  const cleanCode = (code || '').trim().toUpperCase();
  const cleanName = (studentName || '').trim() || 'Anonymous Student';

  // Mark live session as submitted
  if (liveSessions.has(cleanCode)) {
    const ls = liveSessions.get(cleanCode)!;
    ls.status = 'submitted';
    ls.lastActiveAt = new Date().toISOString();
    liveSessions.set(cleanCode, ls);
  }

  // Find assigned unit test questions if present
  const codeData = testCodes.get(cleanCode);
  const allAvailableQuestions = getAllQuestions();
  let relevantQuestions = allAvailableQuestions;
  if (codeData?.unitTestId && unitTests.has(codeData.unitTestId)) {
    const ut = unitTests.get(codeData.unitTestId)!;
    if (ut.questionIds && ut.questionIds.length > 0) {
      const qSet = new Set(ut.questionIds);
      const filtered = allAvailableQuestions.filter((q) => qSet.has(q.id));
      if (filtered.length > 0) relevantQuestions = filtered;
    }
  }

  let totalCorrect = 0;
  let totalWrong = 0;
  let totalUnattempted = 0;

  const subjectMap: Record<SubjectType, { correct: number; wrong: number; unattempted: number; total: number }> = {
    Physics: { correct: 0, wrong: 0, unattempted: 0, total: 0 },
    Chemistry: { correct: 0, wrong: 0, unattempted: 0, total: 0 },
    Botany: { correct: 0, wrong: 0, unattempted: 0, total: 0 },
    Zoology: { correct: 0, wrong: 0, unattempted: 0, total: 0 },
  };

  relevantQuestions.forEach((q, idx) => {
    const userAns = answers && answers[idx] !== undefined ? answers[idx] : null;
    const subj = q.subject;
    if (subjectMap[subj]) {
      subjectMap[subj].total++;
    }

    if (userAns === null) {
      totalUnattempted++;
      if (subjectMap[subj]) subjectMap[subj].unattempted++;
    } else if (userAns === q.ans) {
      totalCorrect++;
      if (subjectMap[subj]) subjectMap[subj].correct++;
    } else {
      totalWrong++;
      if (subjectMap[subj]) subjectMap[subj].wrong++;
    }
  });

  const totalScore = totalCorrect * 4 - totalWrong;
  const maxScore = Math.max(4, relevantQuestions.length * 4);
  const percentage = Number(((totalScore / maxScore) * 100).toFixed(2));

  const sectionScores: SectionScore[] = (['Physics', 'Chemistry', 'Botany', 'Zoology'] as SubjectType[])
    .map((subj) => {
      const data = subjectMap[subj];
      return {
        subject: subj,
        correct: data.correct,
        wrong: data.wrong,
        unattempted: data.unattempted,
        score: data.correct * 4 - data.wrong,
        totalQuestions: data.total,
      };
    })
    .filter((s) => s.totalQuestions > 0);

  const resultRecord: StudentResult = {
    id: `res_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    code: cleanCode,
    studentName: cleanName,
    submittedAt: new Date().toISOString(),
    totalScore,
    maxScore,
    percentage,
    totalCorrect,
    totalWrong,
    totalUnattempted,
    timeTakenSeconds: Math.max(0, Number(timeTakenSeconds) || 0),
    sectionScores,
    answers: Array.isArray(answers) ? answers : [],
  };

  studentResults.unshift(resultRecord);

  // Mark test code as USED so it cannot be reused without teacher issuing or reactivating a code!
  if (testCodes.has(cleanCode)) {
    const item = testCodes.get(cleanCode)!;
    item.status = 'used';
    item.usedAt = resultRecord.submittedAt;
    item.resultId = resultRecord.id;
    testCodes.set(cleanCode, item);
  } else {
    // Save code as used if missing
    testCodes.set(cleanCode, {
      code: cleanCode,
      createdAt: new Date().toISOString(),
      status: 'used',
      assignedStudentName: cleanName,
      usedAt: resultRecord.submittedAt,
      resultId: resultRecord.id,
    });
  }

  saveDataStore();

  res.json({
    success: true,
    result: resultRecord,
  });
});

// Serve frontend / Vite integration
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
