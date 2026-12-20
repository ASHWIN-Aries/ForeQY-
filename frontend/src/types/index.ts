export type UserRole = 'Administrator' | 'Investigator' | 'Evidence Analyst' | 'Case Reviewer';

export interface User {
  id: number;
  name: string;
  email: string;
  username: string;
  role: UserRole;
  created_at: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export type CaseStatus = 'Open' | 'Under Review' | 'Closed';

export interface CaseItem {
  id: number;
  case_code: string;
  title: string;
  description: string;
  category: string;
  status: CaseStatus;
  created_at: string;
  updated_at: string;
  assigned_investigators?: string | null;
  evidence_count?: number;
  conversation_count?: number;
}

export interface EvidenceItem {
  id: number;
  evidence_code: string;
  case_id: number;
  filename: string;
  category: string;
  file_path: string;
  file_size: number;
  page_count: number | null;
  processing_status: 'pending' | 'processing' | 'indexed' | 'failed';
  error_message?: string | null;
  uploaded_by?: number | null;
  uploaded_at: string;
  case_code?: string;
  case_title?: string;
}

export interface Citation {
  evidence_id: number;
  evidence_code?: string;
  filename: string;
  page_number?: number | null;
  excerpt: string;
}

export interface DashboardData {
  stats: {
    total_assigned_cases: number;
    total_evidence_documents: number;
    recent_ai_queries: number;
    recently_updated_cases: number;
    extracted_timeline_events?: number;
    saved_findings?: number;
  };
  recent_cases: CaseItem[];
  recent_queries: {
    id: number;
    question: string;
    created_at: string;
    conversation_id: number;
    case_id: number;
    case_code: string;
    case_title: string;
  }[];
  evidence_overview: {
    total_documents: number;
    categories: { category: string; count: number }[];
    processing_status?: { status: string; count: number }[];
    recent_files: EvidenceItem[];
  };
}
