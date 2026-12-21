import { createPublicKey, verify as verifySignature } from "node:crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const AUDIENCE = "https://brawldaily-pl.vercel.app/api/internal/android-signing";
const EXPECTED_REPOSITORY = "bananek2008/brawldaily";
const EXPECTED_REPOSITORY_ID = "1486126893";
const EXPECTED_WORKFLOW =
  "bananek2008/brawldaily/.github/workflows/build-android.yml@refs/heads/main";

type TokenClaims = {
  iss?: string;
  aud?: string | string[];
  exp?: number;
  nbf?: number;
  repository?: string;
  repository_id?: string | number;
  ref?: string;
  ref_type?: string;
  workflow_ref?: string;
  event_name?: string;
};

type GitHubJwk = JsonWebKey & { kid?: string; use?: string; alg?: string };

function decodeSegment<T>(segment: string): T {
  return JSON.parse(Buffer.from(segment, "base64url").toString("utf8")) as T;
}

async function verifyGitHubActionsToken(token: string): Promise<boolean> {
  const parts = token.split(".");
  if (parts.length !== 3) return false;

  const header = decodeSegment<{ alg?: string; kid?: string }>(parts[0]);
  const claims = decodeSegment<TokenClaims>(parts[1]);
  if (header.alg !== "RS256" || !header.kid) return false;

  const now = Math.floor(Date.now() / 1000);
  const audienceMatches = Array.isArray(claims.aud)
    ? claims.aud.includes(AUDIENCE)
    : claims.aud === AUDIENCE;

  if (
    claims.iss !== "https://token.actions.githubusercontent.com" ||
    !audienceMatches ||
    typeof claims.exp !== "number" ||
    claims.exp <= now ||
    typeof claims.nbf !== "number" ||
    claims.nbf > now + 30 ||
    claims.repository !== EXPECTED_REPOSITORY ||
    String(claims.repository_id) !== EXPECTED_REPOSITORY_ID ||
    claims.ref !== "refs/heads/main" ||
    claims.ref_type !== "branch" ||
    claims.workflow_ref !== EXPECTED_WORKFLOW ||
    !["push", "workflow_dispatch"].includes(claims.event_name ?? "")
  ) {
    return false;
  }

  const jwksResponse = await fetch(
    "https://token.actions.githubusercontent.com/.well-known/jwks",
    { cache: "no-store" }
  );
  if (!jwksResponse.ok) return false;

  const jwks = (await jwksResponse.json()) as { keys?: GitHubJwk[] };
  const jwk = jwks.keys?.find((key) => key.kid === header.kid && key.use === "sig");
  if (!jwk) return false;

  const publicKey = createPublicKey({ key: jwk as never, format: "jwk" });
  return verifySignature(
    "RSA-SHA256",
    Buffer.from(parts[0] + "." + parts[1]),
    publicKey,
    Buffer.from(parts[2], "base64url")
  );
}

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : "";

  try {
    if (!token || !(await verifyGitHubActionsToken(token))) {
      return Response.json(
        { error: "Unauthorized GitHub Actions workflow." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    const keystoreBase64 = process.env.ANDROID_SIGNING_KEYSTORE_B64;
    const storePassword = process.env.ANDROID_SIGNING_STORE_PASSWORD;
    const keyAlias = process.env.ANDROID_SIGNING_KEY_ALIAS;
    const keyPassword = process.env.ANDROID_SIGNING_KEY_PASSWORD;

    if (!keystoreBase64 || !storePassword || !keyAlias || !keyPassword) {
      return Response.json(
        { error: "Android release signing is not configured on the server." },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }

    return Response.json(
      { keystoreBase64, storePassword, keyAlias, keyPassword },
      {
        headers: {
          "Cache-Control": "no-store, private, max-age=0",
          Pragma: "no-cache",
          "X-Content-Type-Options": "nosniff"
        }
      }
    );
  } catch (error) {
    console.error("BrawlDaily Android signing material request failed:", error);
    return Response.json(
      { error: "Could not authorize Android signing request." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}