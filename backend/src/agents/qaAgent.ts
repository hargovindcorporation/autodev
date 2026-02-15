import { aiService } from "../services/aiService";
import { gitlabClient } from "../gitlab/gitlabClient";

export class QAAgent {
  public async execute(issueId: number, branch: string, taskSummary: string): Promise<{
    pipelineId: number;
    pipelineStatus: string;
  }> {
    console.log("[QA] Generating tests and triggering pipeline...");

    const tests = await aiService.generateTests(taskSummary);
    const testPath = `autodev/generated/issue-${issueId}/tests-${Date.now()}.test.ts`;

    await gitlabClient.commitFiles(branch, `test: add generated tests for issue ${issueId}`, [
      { path: testPath, content: tests }
    ]);

    const pipeline = await gitlabClient.triggerPipeline(branch);

    console.log("[QA] Pipeline triggered.");

    return {
      pipelineId: pipeline.id,
      pipelineStatus: pipeline.status
    };
  }
}
