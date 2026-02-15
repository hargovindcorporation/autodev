import { CodeAgent } from "../agents/codeAgent";
import { DeployAgent } from "../agents/deployAgent";
import { PlannerAgent } from "../agents/plannerAgent";
import { QAAgent } from "../agents/qaAgent";
import { SecurityAgent } from "../agents/securityAgent";
import { SelfHealingAgent } from "../agents/selfHealingAgent";
import { gitlabClient } from "../gitlab/gitlabClient";
import { workflowStore } from "../store/inMemoryStore";
import { WorkflowState } from "../types/workflow";

const MAX_RETRIES = 2;

export class Orchestrator {
  private readonly planner = new PlannerAgent();
  private readonly code = new CodeAgent();
  private readonly qa = new QAAgent();
  private readonly security = new SecurityAgent();
  private readonly deploy = new DeployAgent();
  private readonly selfHealing = new SelfHealingAgent();

  public async startFromIssue(input: {
    issueId: number;
    issueIid: number;
    title: string;
    description: string;
  }): Promise<WorkflowState> {
    const initial: WorkflowState = {
      issueId: input.issueId,
      issueIid: input.issueIid,
      title: input.title,
      description: input.description,
      stage: "received",
      riskScore: 0,
      pipelineStatus: "unknown",
      retries: 0,
      logs: ["Workflow received from GitLab webhook"],
      lastUpdatedAt: new Date().toISOString()
    };

    workflowStore.upsert(initial);
    return this.runWorkflow(input.issueId);
  }

  public getStatus(issueId?: number): WorkflowState | undefined {
    return issueId ? workflowStore.get(issueId) : workflowStore.getLatest();
  }

  public async runWorkflow(issueId: number): Promise<WorkflowState> {
    const state = workflowStore.get(issueId);
    if (!state) {
      throw new Error(`Issue ${issueId} not found in workflow store.`);
    }

    try {
      state.stage = "planning";
      workflowStore.upsert(state);
      workflowStore.appendLog(issueId, "[Planner] Starting planning stage");
      state.plan = await this.planner.execute(state.title, state.description);
      workflowStore.upsert(state);

      state.stage = "coding";
      workflowStore.upsert(state);
      workflowStore.appendLog(issueId, "[Code] Starting coding stage");
      const codeResult = await this.code.execute(issueId, state.plan.summary);
      state.currentBranch = codeResult.branch;
      state.mergeRequestUrl = codeResult.mergeRequestUrl;
      workflowStore.upsert(state);

      state.stage = "qa";
      workflowStore.upsert(state);
      workflowStore.appendLog(issueId, "[QA] Starting QA stage");
      const qaResult = await this.qa.execute(issueId, codeResult.branch, state.plan.summary);
      state.pipelineStatus = qaResult.pipelineStatus === "success" ? "success" : "running";
      workflowStore.upsert(state);

      const finalPipelineStatus = await this.waitForPipeline(qaResult.pipelineId);
      state.pipelineStatus = finalPipelineStatus === "success" ? "success" : "failed";
      workflowStore.upsert(state);

      if (finalPipelineStatus !== "success") {
        await this.handlePipelineFailure(state, qaResult.pipelineId);
      }

      state.stage = "security";
      workflowStore.upsert(state);
      workflowStore.appendLog(issueId, "[Security] Starting security stage");
      state.securityReport = await this.security.execute(state.plan.summary);
      state.riskScore = state.securityReport.riskScore;
      workflowStore.upsert(state);

      state.stage = "deploying";
      workflowStore.upsert(state);
      workflowStore.appendLog(issueId, "[Deploy] Starting deploy stage");
      await this.deploy.execute(state.issueIid, state.plan.summary);

      state.stage = "completed";
      workflowStore.appendLog(issueId, "Workflow completed successfully");
      return workflowStore.upsert(state);
    } catch (error) {
      state.stage = "failed";
      workflowStore.appendLog(issueId, `Workflow failed: ${(error as Error).message}`);
      workflowStore.upsert(state);
      throw error;
    }
  }

  public async runSingleStage(issueId: number, stage: "plan" | "code" | "test" | "security" | "deploy"): Promise<WorkflowState> {
    const state = workflowStore.get(issueId);
    if (!state) {
      throw new Error(`Issue ${issueId} not found in workflow store.`);
    }

    if (stage === "plan") {
      state.stage = "planning";
      state.plan = await this.planner.execute(state.title, state.description);
      return workflowStore.upsert(state);
    }

    if (stage === "code") {
      if (!state.plan) {
        state.plan = await this.planner.execute(state.title, state.description);
      }
      state.stage = "coding";
      const codeResult = await this.code.execute(issueId, state.plan.summary);
      state.currentBranch = codeResult.branch;
      state.mergeRequestUrl = codeResult.mergeRequestUrl;
      return workflowStore.upsert(state);
    }

    if (stage === "test") {
      if (!state.currentBranch) {
        throw new Error("No branch available. Run code stage first.");
      }
      state.stage = "qa";
      const result = await this.qa.execute(issueId, state.currentBranch, state.plan?.summary ?? state.title);
      state.pipelineStatus = result.pipelineStatus === "success" ? "success" : "running";
      return workflowStore.upsert(state);
    }

    if (stage === "security") {
      state.stage = "security";
      state.securityReport = await this.security.execute(state.plan?.summary ?? state.description);
      state.riskScore = state.securityReport.riskScore;
      return workflowStore.upsert(state);
    }

    state.stage = "deploying";
    await this.deploy.execute(state.issueIid, state.plan?.summary ?? state.title);
    state.stage = "completed";
    return workflowStore.upsert(state);
  }

  private async waitForPipeline(pipelineId: number): Promise<string> {
    let attempts = 0;

    while (attempts < 10) {
      const status = await gitlabClient.getPipelineStatus(pipelineId);
      if (["success", "failed", "canceled", "skipped"].includes(status)) {
        return status;
      }

      attempts += 1;
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }

    return "failed";
  }

  private async handlePipelineFailure(state: WorkflowState, failedPipelineId: number): Promise<void> {
    workflowStore.appendLog(state.issueId, "[SelfHealing] Pipeline failed, starting remediation");
    const failedJobId = await gitlabClient.getFailedJobIdFromPipeline(failedPipelineId);
    if (!failedJobId) {
      throw new Error("Unable to identify failed job for self-healing.");
    }

    while (state.retries < MAX_RETRIES && state.currentBranch) {
      state.stage = "self-healing";
      state.retries += 1;
      workflowStore.upsert(state);

      const retry = await this.selfHealing.execute(state.currentBranch, failedJobId);
      const status = await this.waitForPipeline(retry.retriedPipelineId);

      if (status === "success") {
        state.pipelineStatus = "success";
        workflowStore.appendLog(state.issueId, "[SelfHealing] Pipeline recovered successfully");
        workflowStore.upsert(state);
        return;
      }

      state.pipelineStatus = "failed";
      workflowStore.appendLog(
        state.issueId,
        `[SelfHealing] Retry ${state.retries} failed with status ${status}`
      );
      workflowStore.upsert(state);
    }

    throw new Error("Pipeline failed after self-healing retries.");
  }
}

export const orchestrator = new Orchestrator();
