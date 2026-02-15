import axios from "axios";

export interface StatusResponse {
  issueId: number;
  stage: string;
  riskScore: number;
  pipelineStatus: string;
  mergeRequestUrl?: string;
  retries: number;
  updatedAt: string;
}

const baseUrl = process.env.AUTODEV_BACKEND_URL || "http://localhost:3000";

export async function getStatus(issueId?: number): Promise<StatusResponse> {
  const response = await axios.get<StatusResponse>(`${baseUrl}/status`, {
    params: issueId ? { issueId } : undefined
  });
  return response.data;
}

export async function runStage(
  issueId: number,
  stage: "plan" | "code" | "test" | "security" | "deploy"
): Promise<void> {
  await axios.post(`${baseUrl}/agents/${issueId}/${stage}`);
}
