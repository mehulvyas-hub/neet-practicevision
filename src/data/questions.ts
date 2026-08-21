import { Question } from '../types';
import { physicsQuestions } from './physicsQuestions';
import { chemistryQuestions } from './chemistryQuestions';
import { botanyQuestions } from './botanyQuestions';
import { zoologyQuestions } from './zoologyQuestions';
import { unitPyqQuestions } from './unitPyqQuestions';

// Total 180 NEET Standard Mock Questions (IDs 1 to 180)
export const questionsData: Question[] = [
  ...physicsQuestions,
  ...chemistryQuestions,
  ...botanyQuestions,
  ...zoologyQuestions,
];

export { unitPyqQuestions };

// Combined built-in repository
export const allBuiltInQuestions: Question[] = [
  ...questionsData,
  ...unitPyqQuestions,
];

export const QUESTIONS = questionsData;

export function getQuestionById(id: number): Question | undefined {
  return allBuiltInQuestions.find((q) => q.id === id);
}

export function getQuestionsBySubject(subject: 'Physics' | 'Chemistry' | 'Botany' | 'Zoology'): Question[] {
  return questionsData.filter((q) => q.subject === subject);
}

