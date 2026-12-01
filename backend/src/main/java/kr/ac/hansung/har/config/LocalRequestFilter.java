package kr.ac.hansung.har.config;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.Set;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class LocalRequestFilter extends OncePerRequestFilter {
  private static final int MAX_BODY = 2097152;
  private static final Set<String> ORIGINS =
      Set.of(
          "http://127.0.0.1:5173",
          "http://localhost:5173",
          "http://127.0.0.1:8080",
          "http://localhost:8080");

  @Override
  protected void doFilterInternal(
      HttpServletRequest req, HttpServletResponse res, FilterChain chain)
      throws ServletException, IOException {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    String host = req.getServerName(), origin = req.getHeader("Origin");
    if (!Set.of("127.0.0.1", "localhost").contains(host)) {
      reject(res, 403, "INVALID_HOST", "로컬 주소로 접속해 주세요.");
      return;
    }
    if (origin != null && !ORIGINS.contains(origin)) {
      reject(res, 403, "ORIGIN_DENIED", "허용되지 않은 출처입니다.");
      return;
    }
    if ("POST".equals(req.getMethod())) {
      if (req.getContentLengthLong() > MAX_BODY) {
        reject(res, 413, "BODY_TOO_LARGE", "본문은 2MiB 이하여야 합니다.");
        return;
      }
      byte[] bytes = req.getInputStream().readNBytes(MAX_BODY + 1);
      if (bytes.length > MAX_BODY) {
        reject(res, 413, "BODY_TOO_LARGE", "본문은 2MiB 이하여야 합니다.");
        return;
      }
      chain.doFilter(
          new HttpServletRequestWrapper(req) {
            @Override
            public ServletInputStream getInputStream() {
              ByteArrayInputStream input = new ByteArrayInputStream(bytes);
              return new ServletInputStream() {
                public int read() {
                  return input.read();
                }

                public boolean isFinished() {
                  return input.available() == 0;
                }

                public boolean isReady() {
                  return true;
                }

                public void setReadListener(ReadListener listener) {}
              };
            }

            @Override
            public BufferedReader getReader() {
              return new BufferedReader(
                  new InputStreamReader(getInputStream(), StandardCharsets.UTF_8));
            }
          },
          res);
    } else chain.doFilter(req, res);
  }

  private void reject(HttpServletResponse res, int status, String code, String message)
      throws IOException {
    res.setStatus(status);
    res.setContentType("application/json;charset=UTF-8");
    res.getWriter()
        .write(
            "{\"status\":"
                + status
                + ",\"code\":\""
                + code
                + "\",\"message\":\""
                + message
                + "\"}");
  }
}
