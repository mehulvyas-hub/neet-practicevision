export type SubjectType = 'Physics' | 'Chemistry' | 'Botany' | 'Zoology';

export interface Question {
  id: number;
  subject: SubjectType;
  q: string;
  opts: string[];
  ans: number;
  diff?: 'easy' | 'moderate' | 'hard';
}

export interface TestFolder {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
}

export interface UnitTest {
  id: string;
  folderId: string;
  unitName: string;
  subject: SubjectType | 'Full Mock';
  timeLimitMinutes: number;
  totalQuestions: number;
  questionIds: number[];
  description?: string;
  createdAt: string;
}

export type CodeStatus = 'active' | 'in_use' | 'used' | 'revoked';

export interface TestCode {
  code: string;
  createdAt: string;
  status: CodeStatus;
  assignedStudentName?: string;
  usedAt?: string;
  resultId?: string;
  folderId?: string;
  unitTestId?: string;
  unitTestTitle?: string;
}

export interface SectionScore {
  subject: SubjectType;
  correct: number;
  wrong: number;
  unattempted: number;
  score: number;
  totalQuestions: number;
}

export interface StudentResult {
  id: string;
  code: string;
  studentName: string;
  submittedAt: string;
  totalScore: number;
  maxScore: number;
  percentage: number;
  totalCorrect: number;
  totalWrong: number;
  totalUnattempted: number;
  timeTakenSeconds: number;
  sectionScores: SectionScore[];
  answers: (number | null)[];
}

export interface CodeValidationResponse {
  valid: boolean;
  message?: string;
  code?: string;
  studentName?: string;
}

export interface TeacherAuthResponse {
  success: boolean;
  token?: string;
  message?: string;
}

export interface ChatMessage {
  id: string;
  sender: 'teacher' | 'student';
  senderName: string;
  text: string;
  timestamp: string;
}

export interface LiveSessionData {
  code: string;
  studentName: string;
  currentQuestionIndex: number;
  currentQuestionId: number;
  currentSubject: SubjectType;
  answeredCount: number;
  markedCount: number;
  visitedCount: number;
  totalQuestions: number;
  timeLeftSeconds: number;
  startedAt: string;
  lastActiveAt: string;
  status: 'active' | 'submitted' | 'idle';
  answers: (number | null)[];
  marked: boolean[];
  visited: boolean[];
  cameraActive?: boolean;
  cameraFrame?: string;
  chatMessages?: ChatMessage[];
}

