import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  consumeRateLimit,
  isSameOriginBrowserRequest,
} from "@/lib/neas-api-security";
import {
  authorizeNeasScope,
  resolveNeasAdminPrincipalFromRequest,
} from "@/lib/neas-workforce-authz";
import {
  evaluateAutoPublication,
  isApprovedOfficialCommercialSourceUrl,
} from "@/lib/giie-commercial";
import { submitCommercialBriefToCms } from "@/lib/giie-cms-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 24 * 1024;

const briefSchema = z
  .object({
    signalId: z
      .string()
      .trim()
      .min(8)
      .max(160)
      .regex(/^[a-zA-Z0-9:_-]+$/),
    title: z.string().trim().min(12).max(180),
    industry: z.string().trim().min(2).max(80),
    summary: z.string().trim().min(80).max(1400),
    body: z.string().trim().min(120).max(6000),
    seoDescription: z.string().trim().min(40).max(160),
    sources: z
      .array(
        z
          .object({
            title: z.string().trim().min(3).max(180),
            publisher: z.string().trim().min(2).max(120),
            url: z.string().url().max(2048),
            // Accepted for backwards compatibility only; this client assertion is ignored.
            official: z.boolean().optional(),
          })
          .strict(),
      )
      .min(2)
      .max(8),
    // Accepted for backwards compatibility only; verification is derived below.
    verification: z.unknown().optional(),
  })
  .strict();

type BodyReadResult =
  | { ok: true; value: unknown }
  | { ok: false; status: 400 | 413; message: string };

async function readBoundedJsonBody(
  request: NextRequest,
): Promise<BodyReadResult> {
  const contentLength = request.headers.get("content-length");
  if (
    contentLength &&
    /^\d+$/.test(contentLength) &&
    Number(contentLength) > MAX_BODY_BYTES
  ) {
    return {
      ok: false,
      status: 413,
      message: "Commercial brief exceeds the 24 KB limit.",
    };
  }

  if (!request.body) {
    return {
      ok: false,
      status: 400,
      message: "Request body must be valid JSON.",
    };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        await reader.cancel().catch(() => undefined);
        return {
          ok: false,
          status: 413,
          message: "Commercial brief exceeds the 24 KB limit.",
        };
      }
      chunks.push(value);
    }
  } catch {
    return {
      ok: false,
      status: 400,
      message: "Request body could not be read.",
    };
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    const decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return { ok: true, value: JSON.parse(decoded) };
  } catch {
    return {
      ok: false,
      status: 400,
      message: "Request body must be valid JSON.",
    };
  }
}

function jsonError(message: string, status: number) {
  return NextResponse.json(
    { success: false, error: message },
    {
      status,
      headers: {
        "Cache-Control": "no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}

export async function POST(request: NextRequest) {
  const principal = resolveNeasAdminPrincipalFromRequest(request);
  if (!principal) return jsonError("Authentication required.", 401);
  if (!authorizeNeasScope(principal, "giie:public:search").allowed) {
    return jsonError("Insufficient GIIE permissions.", 403);
  }

  if (!isSameOriginBrowserRequest(request)) {
    return jsonError("Same-origin request required.", 403);
  }

  const rate = consumeRateLimit(
    request,
    "neas-giie-commercial-cms-submit",
    5,
    60_000,
  );
  if (!rate.allowed) {
    return jsonError("Commercial CMS submission rate limit reached.", 429);
  }

  const body = await readBoundedJsonBody(request);
  if (!body.ok) return jsonError(body.message, body.status);

  const parsed = briefSchema.safeParse(body.value);
  if (!parsed.success) {
    return jsonError(
      "Commercial brief does not meet the market-summary schema.",
      422,
    );
  }

  const hosts = new Set<string>();
  for (const source of parsed.data.sources) {
    if (!isApprovedOfficialCommercialSourceUrl(source.url)) {
      return jsonError(
        "All evidence links must use an approved official HTTPS source host without embedded credentials.",
        422,
      );
    }
    hosts.add(new URL(source.url).hostname.toLowerCase());
  }

  const verification = {
    evidenceClass: "verified-official" as const,
    independentSourceCount: hosts.size,
    contentType: "market-summary" as const,
    hasSourceCitations: true as const,
  };
  const gate = evaluateAutoPublication(verification);
  if (!gate.eligible) return jsonError(gate.reason, 422);
  if (hosts.size < 2) {
    return jsonError(
      "Evidence must contain at least two independent approved official source hosts.",
      422,
    );
  }

  const cmsBrief = {
    ...parsed.data,
    sources: parsed.data.sources.map((source) => ({
      title: source.title,
      publisher: source.publisher,
      url: source.url,
      official: true as const,
    })),
    verification: {
      status: "verified" as const,
      independentSourceCount: hosts.size,
      policyVersion: "neas-giie-commercial-v1" as const,
    },
  };

  try {
    const result = await submitCommercialBriefToCms(cmsBrief);
    return NextResponse.json(
      { ...result, workflow: "pending_review", publication: "not_published" },
      {
        status: result.duplicate ? 200 : 201,
        headers: { "Cache-Control": "no-store, max-age=0" },
      },
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "CMS submission failed.";
    return jsonError(message, 502);
  }
}
