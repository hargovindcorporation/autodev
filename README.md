# AutoDev Team — Autonomous SDLC Agents for GitLab

Production-quality hackathon prototype that automates the SDLC from GitLab issue creation to deployment, with a VS Code sidebar for developer control.

## Architecture

```text
                 +-----------------------------+
                 |         GitLab Issue        |
                 |      (Issue Created Hook)   |
                 +--------------+--------------+
                                |
                                v
+--------------------------+  POST /webhook/gitlab  +-----------------------------+
|     VS Code Extension    +------------------------>       Backend API           |
|   "AutoDev Agents" UI   |                         |  Express + TypeScript      |
|  Plan/Code/Test/Sec/Dep  |<------ REST /agents ---+-----------------------------+
+-------------+------------+                         |  Agent Orchestrator         |
              |                                      |   Issue->Plan->Code->QA     |
              | GET /status                          |   ->Security->Deploy        |
              v                                      |      |                      |
        +-----------+                                |      v                      |
        | Dashboard |                                | SelfHealing Pipeline Agent  |
        +-----------+                                +-------------+---------------+
                                                                    |
                                                                    v
                                                       +-----------------------------+
                                                       |      GitLab Client Layer    |
                                                       | createIssue/createBranch    |
                                                       | commitFiles/createMR        |
                                                       | triggerPipeline/getLogs     |
                                                       +-----------------------------+
```

## Monorepo Structure

```text
autodev/
  backend/
    src/
      agents/
      gitlab/
      orchestrator/
      routes/
      services/
      store/
      types/
      server.ts
  ide-plugin/
    src/
      extension.ts
      sidebarProvider.ts
      api.ts
  .env.example
  README.md
```

## Core Capabilities

- GitLab webhook listener (`POST /webhook/gitlab`) for new issues.
- Planner Agent generates tasks/subtasks/criteria/risks/effort and creates GitLab sub-issues.
- Code Agent creates branch, commits generated code, opens merge request.
- QA Agent generates tests, commits tests, triggers pipeline.
- Security Agent checks OWASP/secrets/SQL injection/password risks and produces risk score (1-10).
- Deploy Agent posts release notes and success comment back to issue.
- Self-Healing Agent fetches failed job logs, asks AI for fix, commits patch, retries pipeline.
- Orchestrator controls full flow with retries and clear stage logging.
- Dashboard API (`GET /status`) returns issue stage, risk score, pipeline status.
- VS Code sidebar plugin to manually invoke each stage.
- In-memory workflow state tracking.

## Environment Variables

Copy `.env.example` to `.env` and set:

- `PORT`
- `OPENAI_API_KEY`
- `GITLAB_TOKEN`
- `GITLAB_PROJECT_ID`
- `GITLAB_BASE_URL` (for GitLab SaaS use `https://gitlab.com/api/v4`)

## Setup

### 1) Backend

```bash
cd backend
npm install
cp ../.env.example .env
# edit .env
npm run dev
```

Backend starts at `http://localhost:3000`.

### 2) VS Code Plugin

```bash
cd ide-plugin
npm install
npm run build
```

Then open `ide-plugin/` in VS Code and press `F5` to launch Extension Development Host.

Optional backend URL override for extension runtime:

```bash
export AUTODEV_BACKEND_URL=http://localhost:3000
```

## GitLab Webhook Setup

In GitLab project:

1. Go to `Settings -> Webhooks`.
2. URL: `http://<your-host>:3000/webhook/gitlab`
3. Trigger: enable `Issues events`.
4. Save and test.

Listener logic accepts issue `open` events and auto-starts orchestration.

## API Endpoints

- `GET /health`
- `GET /status?issueId=<id>`
- `POST /webhook/gitlab`
- `POST /agents/:issueId/plan`
- `POST /agents/:issueId/code`
- `POST /agents/:issueId/test`
- `POST /agents/:issueId/security`
- `POST /agents/:issueId/deploy`

## Example curl Commands

```bash
curl http://localhost:3000/health
```

```bash
curl http://localhost:3000/status?issueId=12345
```

```bash
curl -X POST http://localhost:3000/agents/12345/plan
```

```bash
curl -X POST http://localhost:3000/agents/12345/code
```

## Example GitLab Webhook Payload

```json
{
  "object_kind": "issue",
  "event_type": "issue",
  "object_attributes": {
    "action": "open",
    "id": 12345,
    "iid": 42,
    "title": "Implement user profile export",
    "description": "Need CSV export from settings page"
  }
}
```

## Hackathon Demo Walkthrough

1. Start backend.
2. Create GitLab issue in connected project.
3. Webhook triggers planner and full orchestration.
4. Watch logs: `[Planner] [Code] [QA] [Security] [Deploy] [SelfHealing]`.
5. Open VS Code extension sidebar `AutoDev Agents`.
6. Enter issue ID and invoke any stage manually.
7. Query `GET /status` to show real-time orchestration state.
8. In a forced pipeline failure scenario, show auto patch + retry from Self-Healing Agent.

## Notes on AI Provider

- `aiService.ts` uses OpenAI SDK when `OPENAI_API_KEY` is present.
- If key is absent or model output is invalid, deterministic fallbacks keep the system operational for demos.
