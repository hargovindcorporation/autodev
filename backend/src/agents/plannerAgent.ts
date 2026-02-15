import { aiService } from "../services/aiService";
import { gitlabClient } from "../gitlab/gitlabClient";
import { PlanResult } from "../types/workflow";

export class PlannerAgent {
  public async execute(issueTitle: string, issueDescription: string): Promise<PlanResult> {
    console.log("[Planner] Generating implementation plan...");
    const plan = await aiService.generatePlan({
      title: issueTitle,
      description: issueDescription
    });

    for (const task of plan.tasks) {
      const description = [
        task.description,
        "",
        "Subtasks:",
        ...task.subtasks.map((item, idx) => `${idx + 1}. ${item}`),
        "",
        "Acceptance Criteria:",
        ...task.acceptanceCriteria.map((item) => `- ${item}`),
        "",
        "Risks:",
        ...task.risks.map((item) => `- ${item}`),
        "",
        `Effort: ${task.effortEstimate}`
      ].join("\n");

      try {
        await gitlabClient.createIssue(`[Subtask] ${task.title}`, description);
      } catch (error) {
        console.error("[Planner] Failed to create sub-issue:", error);
      }
    }

    console.log("[Planner] Plan generated and sub-issues requested.");
    return plan;
  }
}
