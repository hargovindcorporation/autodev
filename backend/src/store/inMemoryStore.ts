import { WorkflowState } from "../types/workflow";

class InMemoryStore {
  private readonly workflowByIssueId = new Map<number, WorkflowState>();

  public upsert(state: WorkflowState): WorkflowState {
    this.workflowByIssueId.set(state.issueId, {
      ...state,
      lastUpdatedAt: new Date().toISOString()
    });

    return this.workflowByIssueId.get(state.issueId)!;
  }

  public get(issueId: number): WorkflowState | undefined {
    return this.workflowByIssueId.get(issueId);
  }

  public getLatest(): WorkflowState | undefined {
    const values = Array.from(this.workflowByIssueId.values());
    if (values.length === 0) {
      return undefined;
    }

    return values.sort((a, b) => b.issueId - a.issueId)[0];
  }

  public appendLog(issueId: number, message: string): void {
    const current = this.workflowByIssueId.get(issueId);
    if (!current) {
      return;
    }

    current.logs.push(`[${new Date().toISOString()}] ${message}`);
    current.lastUpdatedAt = new Date().toISOString();
    this.workflowByIssueId.set(issueId, current);
  }
}

export const workflowStore = new InMemoryStore();
