export type WorkflowStage =
  | "received"
  | "planning"
  | "coding"
  | "qa"
  | "security"
  | "deploying"
  | "self-healing"
  | "completed"
  | "failed";

export interface PlanTask {
  title: string;
  description: string;
  subtasks: string[];
  acceptanceCriteria: string[];
  risks: string[];
  effortEstimate: string;
}

export interface PlanResult {
  tasks: PlanTask[];
  summary: string;
}

export interface SecurityReview {
  findings: string[];
  riskScore: number;
  fixes: string[];
}

export interface PipelineFixResult {
  commitMessage: string;
  files: Array<{ path: string; content: string }>;
  reasoning: string;
}

export interface GitLabIssue {
  id: number;
  iid: number;
  title: string;
  description: string;
  web_url?: string;
}

export interface WorkflowState {
  issueId: number;
  issueIid: number;
  title: string;
  description: string;
  stage: WorkflowStage;
  riskScore: number;
  pipelineStatus: "unknown" | "running" | "success" | "failed";
  retries: number;
  logs: string[];
  currentBranch?: string;
  mergeRequestUrl?: string;
  plan?: PlanResult;
  securityReport?: SecurityReview;
  lastUpdatedAt: string;
}
