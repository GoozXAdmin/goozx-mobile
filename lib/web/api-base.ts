export function resolveGatewayApiBaseUrl() {
  const rawBase = process.env.NEXT_PUBLIC_API_URL || "/api/v1";
  const trimmed = rawBase.replace(/\/+$/, "");

  if (trimmed.endsWith("/api/v1")) return trimmed;
  if (trimmed.endsWith("/api")) return `${trimmed}/v1`;
  return `${trimmed}/api/v1`;
}
