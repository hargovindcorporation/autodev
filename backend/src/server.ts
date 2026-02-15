import dotenv from "dotenv";
import express from "express";
import { agentRouter } from "./routes/agentRoutes";
import { webhookRouter } from "./routes/webhookRoutes";
import { orchestrator } from "./orchestrator/orchestrator";

dotenv.config();

const app = express();
app.use(express.json({ limit: "2mb" }));

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "autodev-backend", timestamp: new Date().toISOString() });
});

app.get("/status", (req, res) => {
  const issueId = req.query.issueId ? Number(req.query.issueId) : undefined;
  const state = orchestrator.getStatus(issueId);

  if (!state) {
    return res.status(404).json({ message: "No workflow state found." });
  }

  return res.json({
    issueId: state.issueId,
    stage: state.stage,
    riskScore: state.riskScore,
    pipelineStatus: state.pipelineStatus,
    mergeRequestUrl: state.mergeRequestUrl,
    retries: state.retries,
    updatedAt: state.lastUpdatedAt
  });
});

app.use("/webhook", webhookRouter);
app.use("/agents", agentRouter);

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  console.log(`AutoDev backend listening on port ${port}`);
});
