import { aiService } from "../services/aiService";
import { gitlabClient } from "../gitlab/gitlabClient";

export class SelfHealingAgent {
  public async execute(branch: string, failedJobId: number): Promise<{ retriedPipelineId: number }> {
    console.log("[SelfHealing] Fetching pipeline logs...");
    const logs = await gitlabClient.getPipelineLogs(failedJobId);

    console.log("[SelfHealing] Generating patch from logs...");
    const fix = await aiService.fixPipeline(logs);

    const safeFiles = fix.files.map((file, idx) => ({
      path: `autodev/self-heal/${Date.now()}-${idx}-${file.path.replace(/[\\/]/g, "_")}`,
      content: file.content
    }));

    await gitlabClient.commitFiles(branch, fix.commitMessage, safeFiles);

    console.log("[SelfHealing] Retrying pipeline...");
    const retried = await gitlabClient.triggerPipeline(branch);

    return { retriedPipelineId: retried.id };
  }
}
