// The local Vite proxy forwards /api to Spring Boot. No school credentials are sent.
export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export async function request(path, body, { signal } = {}) {
  const response = await fetch(`/api/v1${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: signal || AbortSignal.timeout(8000),
    cache: "no-store",
  });
  const payload = await response.json();
  if (!response.ok)
    throw new ApiError(
      response.status,
      payload.code,
      payload.message || "요청을 처리하지 못했어요.",
    );
  return payload.data;
}
export const api = {
  health: () => request("/health"),
  publicRoadmaps: () => request("/public-roadmaps"),
  publishRoadmap: (payload) => request("/public-roadmaps", payload),
  withdrawRoadmap: (id, manageToken) =>
    request(`/public-roadmaps/${encodeURIComponent(id)}/withdraw`, {
      manageToken,
    }),
  catalog: () => request("/catalog"),
  advice: (state, signal) =>
    request("/advice", { state: { ...state, name: "학습자" } }, { signal }),
};
