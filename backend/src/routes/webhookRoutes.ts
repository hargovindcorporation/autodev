import { Router } from "express";
import { parseIssueWebhook } from "../gitlab/webhookHandler";
import { orchestrator } from "../orchestrator/orchestrator";

export const webhookRouter = Router();

webhookRouter.post("/gitlab", async (req, res) => {
  try {
    const parsed = parseIssueWebhook(req);

    if (!parsed.isNewIssueEvent || !parsed.issueId || !parsed.issueIid) {
      return res.status(200).json({ message: "Ignored: not a new issue event." });
    }

    const issueInput = {
      issueId: parsed.issueId,
      issueIid: parsed.issueIid,
      title: parsed.title || "Untitled",
      description: parsed.description || ""
    };

    orchestrator
      .startFromIssue(issueInput)
      .then(() => {
        // Intentionally detached processing for webhook responsiveness.
      })
      .catch((error) => {
        console.error("[Webhook] Workflow start failed:", error);
      });

    return res.status(200).json({ message: "Workflow started", issueId: parsed.issueId });
  } catch (error) {
    return res.status(500).json({ message: (error as Error).message });
  }
});
