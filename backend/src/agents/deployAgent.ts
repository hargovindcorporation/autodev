import { gitlabClient } from "../gitlab/gitlabClient";

export class DeployAgent {
  public async execute(issueIid: number, summary: string): Promise<string> {
    console.log("[Deploy] Deploying and posting release notes...");

    const releaseNotes = [
      "## AutoDev Deployment Summary",
      `- Time: ${new Date().toISOString()}`,
      `- Scope: ${summary}`,
      "- Status: Deployment triggered successfully"
    ].join("\n");

    // For hackathon prototype this simulates deployment side effect.
    await gitlabClient.commentOnIssue(
      issueIid,
      `${releaseNotes}\n\nDeployment successful via DeployAgent.`
    );

    console.log("[Deploy] Deployment completed.");
    return releaseNotes;
  }
}
