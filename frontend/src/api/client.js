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
  // 서버가 꺼져 있으면 프록시가 JSON이 아닌 답을 돌려준다.
  const payload = await response.json().catch(() => null);
  if (!payload)
    throw new ApiError(
      response.status,
      "UNAVAILABLE",
      "서버에 연결하지 못했습니다.",
    );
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
  login: (studentId, password) =>
    request("/auth/login", { studentId, password }),
  logout: () => request("/auth/logout", {}),
  records: (id) => request(`/students/${encodeURIComponent(id)}/records`),
  saveRecords: (id, revision, state) =>
    request(`/students/${encodeURIComponent(id)}/records`, { revision, state }),
  catalog: () => request("/catalog"),
  advice: (state, signal) =>
    request("/advice", { state: { ...state, name: "학습자" } }, { signal }),
};
