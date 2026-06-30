export interface User {
  id: string;
  name: string;
  email: string;
  role: "applicant" | "reviewer";
}

export interface GrantQuestion {
  id: string;
  label: string;
  type: "short" | "long" | "number";
  placeholder?: string;
  required: boolean;
}

export interface Grant {
  id: string;
  title: string;
  description: string;
  sponsor: string;
  category: string;
  budget: number;
  deadline: string;
  eligibility: string[];
  questions: GrantQuestion[];
}

export interface ApplicationAnswer {
  questionId: string;
  answer: string;
}

export interface AIReview {
  overallScore: number;
  strengths: string[];
  improvements: string[];
  recommendation: string;
  reviewedAt: string;
}

export interface Application {
  id: string;
  grantId: string;
  applicantId: string;
  applicantName: string;
  answers: ApplicationAnswer[];
  status: "draft" | "submitted" | "approved" | "rejected";
  submittedAt?: string;
  reviewerFeedback?: string;
  aiReview?: AIReview;
}
