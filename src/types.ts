export type OlympiadStatus = 'active' | 'upcoming' | 'finished';
export type PaymentStatus = 'free' | 'pending' | 'paid';
export type CorrectOption = 'A' | 'B' | 'C' | 'D';

export interface TeacherUser {
  id: string;
  username: string;
  fullName: string;
}

export interface Student {
  id: string;
  firstName: string;
  lastName: string;
  grade: number;
  lookupId?: string;
  createdAt: string;
}

export interface Question {
  id: string;
  olympiadId: string;
  stageNumber: number;
  order: number;
  text: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: CorrectOption;
  points: number;
}

export interface Olympiad {
  id: string;
  title: string;
  subject: string;
  description: string;
  rules: string;
  prizeInfo: string;
  minGrade: number;
  maxGrade: number;
  stagesCount: number;
  questionsCount: number;
  priceUzs: number;
  durationMinutes: number;
  status: OlympiadStatus;
  startAt: string;
  endAt: string;
  isPublished: boolean;
  createdAt: string;
  participantsCount?: number;
  actualQuestionsCount?: number;
}

export interface Registration {
  id: string;
  olympiadId: string;
  studentId: string;
  paymentStatus: PaymentStatus;
  receiptCode: string;
  registeredAt: string;
}

export interface Attempt {
  id: string;
  registrationId: string;
  olympiadId: string;
  studentId: string;
  startedAt: string;
  finishedAt: string | null;
  score: number;
  maxScore: number;
  durationSeconds: number;
  isSubmitted: boolean;
  answers: Record<string, CorrectOption>;
}

export interface ParticipantRow {
  registration: Registration;
  student: Student;
  attempt: Attempt | null;
}

export interface LeaderboardRow {
  rank: number;
  studentName: string;
  grade: number;
  score: number;
  maxScore: number;
  durationSeconds: number;
  finishedAt: string | null;
  studentId: string;
}

export interface RecentResultRow {
  id: string;
  studentName: string;
  grade: number;
  contestTitle: string;
  score: number;
  maxScore: number;
  durationSeconds: number;
}

export interface DjangoFileEntry {
  path: string;
  content: string;
}
