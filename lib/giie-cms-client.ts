import { createHmac, randomUUID } from "node:crypto";

export type NeasCmsBrief = {
  signalId: string;
  title: string;
  industry: string;
  summary: string;
  body: string;
  seoDescription: string;
  sources: Array<{
    title: string;
    publisher: string;
    url: string;
    official: true;
  }>;
  verification: {
    status: "verified";
    independentSourceCount: number;
    policyVersion: "neas-giie-commercial-v1";
  };
};

export function resolveNeasCmsEndpoint(raw: string): URL {
  let endpoint: URL;
  try {
    endpoint = new URL(raw);
  } catch {
    throw new Error("NEAS CMS endpoint must be a valid URL.");
  }
  if (
    endpoint.protocol !== "https:" ||
    endpoint.hostname !== "www.nextedge-access-solutions.com" ||
    endpoint.port ||
    endpoint.pathname !== "/api/integrations/giie/commercial-briefs" ||
    endpoint.username ||
    endpoint.password ||
    endpoint.search ||
    endpoint.hash
  ) {
    throw new Error("NEAS CMS endpoint must be the approved HTTPS website integration route.");
  }
  return endpoint;
}

export function createNeasCmsSignature(
  secret: string,
  timestamp: string,
  requestId: string,
  serializedBody: string,
): string {
  return createHmac("sha256", secret)
    .update(`${timestamp}.${requestId}.${serializedBody}`)
    .digest("hex");
}

export async function submitCommercialBriefToCms(
  brief: NeasCmsBrief,
): Promise<{ success: true; duplicate: boolean; pageId: number; status: "pending_review"; slug: string }> {
  const rawEndpoint = process.env.NEAS_CMS_PUBLISH_URL ?? "";
  const secret = process.env.NEAS_CMS_HMAC_SECRET ?? "";
  if (secret.length < 32) throw new Error("NEAS CMS signing secret is not configured.");
  if (!rawEndpoint) throw new Error("NEAS CMS endpoint is not configured.");

  const endpoint = resolveNeasCmsEndpoint(rawEndpoint);
  const serializedBody = JSON.stringify(brief);
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const requestId = randomUUID();
  const signature = createNeasCmsSignature(secret, timestamp, requestId, serializedBody);

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-NEAS-Timestamp": timestamp,
      "X-NEAS-Request-Id": requestId,
      "X-NEAS-Signature": signature,
    },
    body: serializedBody,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(`NEAS CMS intake rejected the brief (HTTP ${response.status}).`);
  }
  const result: unknown = await response.json();
  if (
    !result ||
    typeof result !== "object" ||
    !("success" in result) ||
    result.success !== true ||
    !("pageId" in result) ||
    typeof result.pageId !== "number" ||
    !Number.isSafeInteger(result.pageId) ||
    result.pageId <= 0 ||
    !("status" in result) ||
    result.status !== "pending_review" ||
    !("slug" in result) ||
    typeof result.slug !== "string" ||
    !result.slug.trim() ||
    !("duplicate" in result) ||
    typeof result.duplicate !== "boolean"
  ) {
    throw new Error("NEAS CMS returned an invalid or non-reviewable intake response.");
  }
  return {
    success: true,
    duplicate: result.duplicate,
    pageId: result.pageId,
    status: "pending_review",
    slug: result.slug,
  };
}
