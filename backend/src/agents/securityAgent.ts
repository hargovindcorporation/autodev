import { aiService } from "../services/aiService";
import { SecurityReview } from "../types/workflow";

export class SecurityAgent {
  public async execute(context: string): Promise<SecurityReview> {
    console.log("[Security] Running security scan...");
    const report = await aiService.reviewSecurity(context);
    console.log(`[Security] Risk score: ${report.riskScore}`);
    return report;
  }
}
