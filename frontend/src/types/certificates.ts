export type CertificateStatus = "verified" | "revoked" | "expired";

export interface VerifiedCertificate {
  certificate_code: string;
  status: CertificateStatus;
  category: string;
  category_label: string;
  title: string;
  description: string | null;
  program_name: string | null;
  grade_or_score: string | null;
  recipient_name: string;
  recipient_aptrun_id: string | null;
  college_name: string | null;
  issued_at: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  revoked_reason: string | null;
  issuer: string;
}

export interface VerifyHolder {
  name: string;
  aptrun_id: string;
  college_name: string | null;
  member_since_year: string | null;
}

export type VerifyResponse =
  | {
      found: true;
      kind: "certificate";
      verified: boolean;
      certificate: VerifiedCertificate;
    }
  | {
      found: true;
      kind: "user";
      holder: VerifyHolder;
      certificates: VerifiedCertificate[];
    }
  | {
      found: false;
      kind: "empty" | "not_found";
      query?: string;
      message: string;
    };

export interface GlobalSearchResponse {
  query: string;
  verification: VerifyResponse | null;
  articles: { slug: string; title: string; excerpt: string | null }[];
  problems: { slug: string; title: string; difficulty: string }[];
}

export interface AdminCertificate extends VerifiedCertificate {
  id: number;
  milestone_key?: string | null;
  user_id: number | null;
  college_id: number | null;
  recipient_email: string | null;
  issued_by_name: string | null;
  notified_at?: string | null;
  emailed_at?: string | null;
  created_at: string | null;
}

export interface CertificateCategoryOption {
  code: string;
  label: string;
}

export interface AdminCertificatesResponse {
  certificates: {
    data: AdminCertificate[];
    current_page: number;
    last_page: number;
    total: number;
  };
  categories: CertificateCategoryOption[];
  summary: {
    total: number;
    active: number;
    revoked: number;
  };
}
