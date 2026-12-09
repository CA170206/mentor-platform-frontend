import { NextResponse, type NextRequest } from "next/server";

const HOP_BY_HOP_REQUEST_HEADERS = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "host",
  "content-length",
]);

const HOP_BY_HOP_RESPONSE_HEADERS = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "content-encoding",
  "content-length",
  "set-cookie",
]);

function getBackendOrigin(): string {
  const configured =
    process.env.BACKEND_API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:5000";
  return configured.trim().replace(/\/+$/, "");
}

function isFrontendHttps(request: NextRequest): boolean {
  const forwardedProto = String(
    request.headers.get("x-forwarded-proto") || ""
  )
    .split(",")[0]
    .trim()
    .toLowerCase();
  if (forwardedProto) {
    return forwardedProto === "https";
  }
  return request.nextUrl.protocol === "https:";
}

function rewriteSetCookieForFirstParty(
  rawCookie: string,
  httpsRequest: boolean
): string {
  const parts = rawCookie
    .split(";")
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length === 0) return rawCookie;

  const [nameValue, ...attrs] = parts;
  const filtered: string[] = [nameValue];
  let hasSameSite = false;
  let hasSecure = false;

  for (const attr of attrs) {
    const lower = attr.toLowerCase();
    // Bind cookie strictly to the first-party frontend host
    if (lower.startsWith("domain=")) continue;
    if (lower.startsWith("samesite=")) {
      hasSameSite = true;
      filtered.push("SameSite=Lax");
      continue;
    }
    if (lower === "secure") {
      if (httpsRequest) {
        hasSecure = true;
        filtered.push("Secure");
      }
      continue;
    }
    filtered.push(attr);
  }

  if (!hasSameSite) {
    filtered.push("SameSite=Lax");
  }
  if (httpsRequest && !hasSecure) {
    filtered.push("Secure");
  }

  return filtered.join("; ");
}

async function proxyRequest(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  const backendOrigin = getBackendOrigin();
  const joinedPath = path.map((seg) => encodeURIComponent(seg)).join("/");
  const targetUrl = `${backendOrigin}/api/${joinedPath}${request.nextUrl.search}`;

  const headers = new Headers();
  request.headers.forEach((value, key) => {
    if (!HOP_BY_HOP_REQUEST_HEADERS.has(key.toLowerCase())) {
      headers.set(key, value);
    }
  });

  const method = request.method.toUpperCase();
  const hasBody = method !== "GET" && method !== "HEAD";
  const body = hasBody ? await request.arrayBuffer() : undefined;

  let backendResponse: Response;
  try {
    backendResponse = await fetch(targetUrl, {
      method,
      headers,
      body: hasBody && body && body.byteLength > 0 ? body : undefined,
      redirect: "manual",
      cache: "no-store",
    });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        message:
          err instanceof Error
            ? `Unable to reach backend (${err.message}).`
            : "Unable to connect to the backend server.",
      },
      {
        status: 502,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, private",
        },
      }
    );
  }

  const responseHeaders = new Headers();
  backendResponse.headers.forEach((value, key) => {
    if (!HOP_BY_HOP_RESPONSE_HEADERS.has(key.toLowerCase())) {
      responseHeaders.set(key, value);
    }
  });
  responseHeaders.set(
    "Cache-Control",
    "no-store, no-cache, must-revalidate, private"
  );

  const httpsRequest = isFrontendHttps(request);
  const rawCookies =
    typeof backendResponse.headers.getSetCookie === "function"
      ? backendResponse.headers.getSetCookie()
      : [];

  for (const rawCookie of rawCookies) {
    responseHeaders.append(
      "Set-Cookie",
      rewriteSetCookieForFirstParty(rawCookie, httpsRequest)
    );
  }

  const responseBody = await backendResponse.arrayBuffer();
  return new NextResponse(responseBody, {
    status: backendResponse.status,
    headers: responseHeaders,
  });
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, context);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, context);
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, context);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, context);
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, context);
}

export async function OPTIONS(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, context);
}
