import { Request } from "express";

export interface IssueWebhookPayload {
  object_kind: string;
  event_type?: string;
  object_attributes?: {
    action?: string;
    id?: number;
    iid?: number;
    title?: string;
    description?: string;
  };
}

export function parseIssueWebhook(req: Request): {
  isNewIssueEvent: boolean;
  issueId?: number;
  issueIid?: number;
  title?: string;
  description?: string;
} {
  const payload = req.body as IssueWebhookPayload;
  const attrs = payload.object_attributes;

  const isIssue = payload.object_kind === "issue";
  const isOpenAction = attrs?.action === "open";

  if (!isIssue || !isOpenAction || !attrs?.id || !attrs?.iid || !attrs.title) {
    return { isNewIssueEvent: false };
  }

  return {
    isNewIssueEvent: true,
    issueId: attrs.id,
    issueIid: attrs.iid,
    title: attrs.title,
    description: attrs.description || ""
  };
}
