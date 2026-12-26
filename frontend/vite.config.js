import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
const PORT = 5173,
  API = process.env.HAR_API || "http://127.0.0.1:8080",
  // 가상 학생 로그인과 기록은 student-demo 프로필 서버가 맡는다.
  STUDENT_API = process.env.HAR_STUDENT_API || "http://127.0.0.1:8094";
/* 서버는 같은 출처의 로그인 요청만 받는다. 이 개발 서버가 보낸 요청일 때만 출처를 서버 주소로 바꾼다.
   다른 사이트가 보낸 요청은 그대로 전달하므로 서버가 거절한다. */
const student = {
  target: STUDENT_API,
  changeOrigin: true,
  configure: (proxy) =>
    proxy.on("proxyReq", (request, incoming) => {
      const own = [`http://127.0.0.1:${PORT}`, `http://localhost:${PORT}`];
      if (own.includes(incoming.headers.origin))
        request.setHeader("origin", new URL(STUDENT_API).origin);
    }),
};
/* 공개 로드맵은 두 서버에 모두 있다. 로그인한 학생의 요청만 학생 서버로 보낸다. */
const PUBLIC = "/api/v1/public-roadmaps",
  STUDENT_PREFIX = "/student-server";
const publicRoadmaps = {
  name: "har-public-roadmaps",
  configureServer(server) {
    server.middlewares.use((request, _, next) => {
      if (
        request.url.startsWith(PUBLIC) &&
        /(^|;\s*)HARSESSION=/.test(request.headers.cookie || "")
      )
        request.url = STUDENT_PREFIX + request.url;
      next();
    });
  },
};
export default defineConfig({
  plugins: [react(), publicRoadmaps],
  base: "./",
  server: {
    host: "127.0.0.1",
    port: PORT,
    strictPort: true,
    proxy: {
      "/api/v1/auth": student,
      "/api/v1/students": student,
      [STUDENT_PREFIX]: {
        ...student,
        rewrite: (path) => path.slice(STUDENT_PREFIX.length),
      },
      "/api": API,
    },
  },
  build: { outDir: "../dist", emptyOutDir: true },
});
