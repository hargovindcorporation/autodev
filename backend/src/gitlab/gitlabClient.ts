import axios, { AxiosInstance } from "axios";
import { GitLabIssue } from "../types/workflow";

interface CommitFile {
  path: string;
  content: string;
}

class GitLabClient {
  private readonly http: AxiosInstance;
  private readonly projectId: string;

  constructor() {
    const baseUrl = process.env.GITLAB_BASE_URL || "https://gitlab.com/api/v4";
    const token = process.env.GITLAB_TOKEN || "";
    this.projectId = process.env.GITLAB_PROJECT_ID || "";

    this.http = axios.create({
      baseURL: baseUrl,
      headers: {
        "PRIVATE-TOKEN": token,
        "Content-Type": "application/json"
      },
      timeout: 20000
    });
  }

  private ensureConfig(): void {
    if (!process.env.GITLAB_TOKEN || !this.projectId) {
      throw new Error(
        "Missing GitLab config: set GITLAB_TOKEN and GITLAB_PROJECT_ID."
      );
    }
  }

  public async createIssue(title: string, description: string): Promise<GitLabIssue> {
    this.ensureConfig();
    const response = await this.http.post(
      `/projects/${encodeURIComponent(this.projectId)}/issues`,
      { title, description }
    );
    return response.data as GitLabIssue;
  }

  public async createBranch(branch: string, ref = "main"): Promise<void> {
    this.ensureConfig();
    await this.http.post(`/projects/${encodeURIComponent(this.projectId)}/repository/branches`, {
      branch,
      ref
    });
  }

  public async commitFiles(
    branch: string,
    commitMessage: string,
    files: CommitFile[]
  ): Promise<void> {
    this.ensureConfig();

    const actions = files.map((file) => ({
      action: "create",
      file_path: file.path,
      content: file.content
    }));

    await this.http.post(`/projects/${encodeURIComponent(this.projectId)}/repository/commits`, {
      branch,
      commit_message: commitMessage,
      actions
    });
  }

  public async createMergeRequest(
    sourceBranch: string,
    targetBranch: string,
    title: string,
    description: string
  ): Promise<{ web_url: string; iid: number }> {
    this.ensureConfig();
    const response = await this.http.post(
      `/projects/${encodeURIComponent(this.projectId)}/merge_requests`,
      {
        source_branch: sourceBranch,
        target_branch: targetBranch,
        title,
        description
      }
    );

    return response.data as { web_url: string; iid: number };
  }

  public async getPipelineStatus(pipelineId: number): Promise<string> {
    this.ensureConfig();
    const response = await this.http.get(
      `/projects/${encodeURIComponent(this.projectId)}/pipelines/${pipelineId}`
    );
    return response.data.status as string;
  }

  public async getPipelineLogs(jobId: number): Promise<string> {
    this.ensureConfig();
    const response = await this.http.get(
      `/projects/${encodeURIComponent(this.projectId)}/jobs/${jobId}/trace`
    );
    return typeof response.data === "string"
      ? response.data
      : JSON.stringify(response.data);
  }

  public async getFailedJobIdFromPipeline(pipelineId: number): Promise<number | null> {
    this.ensureConfig();
    const response = await this.http.get(
      `/projects/${encodeURIComponent(this.projectId)}/pipelines/${pipelineId}/jobs`
    );

    const jobs = response.data as Array<{ id: number; status: string }>;
    const failed = jobs.find((job) => job.status === "failed");
    return failed?.id ?? null;
  }

  public async triggerPipeline(ref = "main"): Promise<{ id: number; status: string }> {
    this.ensureConfig();
    const response = await this.http.post(
      `/projects/${encodeURIComponent(this.projectId)}/pipeline`,
      { ref }
    );
    return response.data as { id: number; status: string };
  }

  public async commentOnIssue(issueIid: number, body: string): Promise<void> {
    this.ensureConfig();
    await this.http.post(
      `/projects/${encodeURIComponent(this.projectId)}/issues/${issueIid}/notes`,
      { body }
    );
  }
}

export const gitlabClient = new GitLabClient();
