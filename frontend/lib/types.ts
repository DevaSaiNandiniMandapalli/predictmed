export type Role = "admin" | "reviewer" | "analyst" | "viewer";

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: Role;
  is_active: boolean;
}

export interface Permissions {
  role: Role;
  can_manage_patients: boolean;
  can_import_labs: boolean;
  can_run_workflows: boolean;
  can_review: boolean;
  can_view_audit: boolean;
  can_manage_users: boolean;
}

export interface LabPoint {
  date: string;
  value: number;
  unit: string;
  source_ref: string;
}

export interface LabRecord {
  id: number;
  patient_id: number;
  observation_date: string;
  egfr: number | null;
  creatinine: number | null;
  creatinine_unit: string;
  source_ref: string;
  created_at: string | null;
}

export interface DataQuality {
  score: number;
  status: "good" | "fair" | "poor";
  warning_count: number;
  warnings: { code: string; message: string; severity: string }[];
  sufficient_history: boolean;
  observation_count: number;
  missing_fields: string[];
}

export interface Trends {
  patient_id: number;
  patient_code: string;
  observation_count: number;
  egfr_points: LabPoint[];
  creatinine_series: Record<string, LabPoint[]>;
  creatinine_units: string[];
  latest: LabPoint | null;
  previous: LabPoint | null;
  earliest: LabPoint | null;
  absolute_change: number | null;
  percentage_change: number | null;
  duration_days: number | null;
  median_interval_days: number | null;
  intervals: number[];
  data_quality: DataQuality;
  notes: string[];
}

export interface PatientSummary {
  id: number;
  patient_code: string;
  sex: string;
  birth_year: number;
  status: "active" | "archived";
  notes: string | null;
  created_at: string | null;
  record_count: number;
  latest_egfr: LabPoint | null;
  previous_egfr: LabPoint | null;
  absolute_change: number | null;
  percentage_change: number | null;
  has_history: boolean;
  data_quality_score: number;
  warning_count: number;
}

export interface PatientDetail extends PatientSummary {
  labs: LabRecord[];
  trends: Trends;
}

export interface ExplanationStep {
  order: number;
  title: string;
  expression: string;
  result: string;
}

export interface Measurement {
  record_id: number;
  date: string;
  egfr: number | null;
  creatinine: number | null;
  creatinine_unit: string;
  source_ref: string;
}

export interface Explanation {
  patient_id: number;
  patient_code: string;
  generated_from: string[];
  measured: Measurement[];
  calculated: Record<string, unknown>;
  calculation_steps: ExplanationStep[];
  data_quality: DataQuality;
  measured_vs_calculated: { field: string; kind: string; detail: string }[];
  model_explainability: { status: string; reason: string; feature_attributions: unknown[] };
  source_references: { source_ref: string; observation_count: number; first_date: string; last_date: string }[];
  reproducibility: Record<string, unknown>;
  limitations: string[];
  evidence_fingerprint: string;
}

export interface Stage {
  id: number;
  stage_index: number;
  stage_key: string;
  stage_name: string;
  status: "pending" | "running" | "completed" | "failed" | "blocked";
  output: Record<string, unknown> | null;
  error: string | null;
  started_at: string | null;
  finished_at: string | null;
  duration_ms: number | null;
}

export interface Review {
  id: number;
  workflow_id: number;
  decision: "approved" | "returned";
  comments: string | null;
  evidence_fingerprint: string | null;
  created_at: string | null;
  reviewer: string | null;
  reviewer_role: string | null;
}

export interface Workflow {
  id: number;
  patient_id: number;
  patient_code: string;
  status: WorkflowStatus;
  current_stage: number;
  date_from: string | null;
  date_to: string | null;
  evidence_fingerprint: string | null;
  error: string | null;
  created_at: string | null;
  started_at: string | null;
  finished_at: string | null;
  stage_counts: { completed: number; blocked: number; failed: number; pending: number; total: number };
  review_count: number;
  stages?: Stage[];
  reviews?: Review[];
  evidence_changed?: boolean | null;
  last_review?: Review | null;
}

export type WorkflowStatus =
  | "created" | "running" | "needs_review" | "completed" | "failed" | "blocked" | "cancelled";

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

export interface Dashboard {
  patients: { total: number; active: number; archived: number; with_history: number };
  laboratory: { records: number; creatinine_mg_dl: number; creatinine_umol_l: number };
  workflows: Record<WorkflowStatus, number> & { total: number };
  reviews: { decisions: number; returned: number; approved: number };
  data_quality: { average_score: number | null; warning_total: number; patients_without_history: number };
  readiness: { registered_models: number; approved_models: number; datasets_tracked: number; datasets_target_approved: number };
  recent_workflows: Workflow[];
  recent_activity: { id: number; action: string; entity_type: string; entity_id: string | null; actor: string; created_at: string }[];
  system: { status: string; ai_provider: string };
}

export interface Readiness {
  status: string;
  training_readiness: string;
  evaluation_readiness: string;
  prediction_available: boolean;
  blockers: string[];
  registry: { id: number; name: string; version: string; status: string; target: string; notes: string | null; updated_at: string | null }[];
  feature_schema: {
    features: { name: string; type: string; source: string; status: string; note: string }[];
    target: string;
    target_approved: boolean;
    labels_available: number;
  };
  datasets: Dataset[];
  planned_vs_implemented: { item: string; state: string }[];
  ai_provider: { configured: boolean; note: string };
}

export interface Dataset {
  id: number;
  name: string;
  provider: string;
  access_status: string;
  target_approved: boolean;
  findings: string;
  reviewed_at: string | null;
}

export interface Health {
  status: string;
  app: string;
  version: string;
  environment: string;
  database: { connected: boolean; engine: string; error: string | null };
  checks: { name: string; status: string; detail: string }[];
  supported_creatinine_units: string[];
  time: string;
}

export interface AuditEntry {
  id: number;
  action: string;
  entity_type: string;
  entity_id: string | null;
  actor: string;
  ip_address: string | null;
  detail: Record<string, unknown> | null;
  created_at: string | null;
}

export interface ReviewWorkspace {
  workflow: Workflow;
  patient: PatientDetail;
  trends: Trends;
  explanation: Explanation;
  evidence_changed: boolean | null;
  can_review: boolean;
}

export interface ReviewStats {
  total_workflows: number;
  pending: number;
  approved: number;
  blocked: number;
  failed: number;
  returned: number;
}
