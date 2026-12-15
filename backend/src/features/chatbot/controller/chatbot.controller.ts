import { createHmac } from "node:crypto";
import { Request, Response, NextFunction } from "express";
import { UserIdentity } from "@shared/src/entity";

type AuthenticatedRequest = Request & { user?: UserIdentity };

const requiredSecret = (): string => {
  const secret = process.env.CHATBOT_INTERNAL_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("CHATBOT_INTERNAL_SECRET must contain at least 32 characters");
  }
  return secret;
};

export const chatbotController = {
  async streamSessionChat(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    const sessionId = req.params.sessionId;
    if (typeof sessionId !== "string") {
      res.status(400).json({ error: "Invalid session id" });
      return;
    }

    const serviceUrl = process.env.CHATBOT_INTERNAL_URL;
    if (!serviceUrl) {
      next(new Error("CHATBOT_INTERNAL_URL is not configured"));
      return;
    }

    const body = JSON.stringify(req.body ?? {});
    const timestamp = Date.now().toString();
    const canonicalRequest = [
      timestamp,
      "POST",
      `/sessions/${sessionId}/chat`,
      req.user.userId,
      req.user.accountRole,
      body,
    ].join("\n");
    const signature = createHmac("sha256", requiredSecret())
      .update(canonicalRequest)
      .digest("hex");
    const abortController = new AbortController();

    res.on("close", () => {
      if (!res.writableEnded) abortController.abort();
    });

    try {
      const upstream = await fetch(
        `${serviceUrl.replace(/\/$/, "")}/sessions/${encodeURIComponent(sessionId)}/chat`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-LMS-User-Id": req.user.userId,
            "X-LMS-Account-Role": req.user.accountRole,
            "X-LMS-Timestamp": timestamp,
            "X-LMS-Signature": signature,
          },
          body,
          signal: abortController.signal,
        },
      );

      res.status(upstream.status);
      res.setHeader("Content-Type", upstream.headers.get("content-type") ?? "application/json");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("X-Accel-Buffering", "no");

      if (!upstream.ok || !upstream.body) {
        res.end(await upstream.text());
        return;
      }

      for await (const chunk of upstream.body) {
        if (!res.write(Buffer.from(chunk))) {
          await new Promise<void>(resolve => res.once("drain", resolve));
        }
      }
      res.end();
    } catch (error) {
      if (abortController.signal.aborted) return;
      next(error);
    }
  },
};
