import { Router } from "express";
import { orchestrator } from "../orchestrator/orchestrator";

export const agentRouter = Router();

agentRouter.post("/:issueId/plan", async (req, res) => {
  try {
    const state = await orchestrator.runSingleStage(Number(req.params.issueId), "plan");
    return res.json(state);
  } catch (error) {
    return res.status(500).json({ message: (error as Error).message });
  }
});

agentRouter.post("/:issueId/code", async (req, res) => {
  try {
    const state = await orchestrator.runSingleStage(Number(req.params.issueId), "code");
    return res.json(state);
  } catch (error) {
    return res.status(500).json({ message: (error as Error).message });
  }
});

agentRouter.post("/:issueId/test", async (req, res) => {
  try {
    const state = await orchestrator.runSingleStage(Number(req.params.issueId), "test");
    return res.json(state);
  } catch (error) {
    return res.status(500).json({ message: (error as Error).message });
  }
});

agentRouter.post("/:issueId/security", async (req, res) => {
  try {
    const state = await orchestrator.runSingleStage(Number(req.params.issueId), "security");
    return res.json(state);
  } catch (error) {
    return res.status(500).json({ message: (error as Error).message });
  }
});

agentRouter.post("/:issueId/deploy", async (req, res) => {
  try {
    const state = await orchestrator.runSingleStage(Number(req.params.issueId), "deploy");
    return res.json(state);
  } catch (error) {
    return res.status(500).json({ message: (error as Error).message });
  }
});
