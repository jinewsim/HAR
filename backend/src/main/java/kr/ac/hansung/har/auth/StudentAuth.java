package kr.ac.hansung.har.auth;

import jakarta.servlet.http.*;
import java.util.Map;
import kr.ac.hansung.har.api.ApiException;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.*;

@RestController
@Profile("student-demo")
@RequestMapping("/api/v1/auth")
public final class StudentAuth {
  private static final String KEY = "har.student";
  private final StudentAccounts accounts;

  StudentAuth(StudentAccounts accounts) { this.accounts = accounts; }

  public static String current(HttpServletRequest req) {
    var session = req.getSession(false);
    return session == null ? null : (String) session.getAttribute(KEY);
  }

  public static String require(HttpServletRequest req, String target) {
    String student = current(req);
    if (student == null) throw new ApiException(401,"LOGIN_REQUIRED","로그인이 필요합니다.");
    if (target != null && !student.equals(target))
      throw new ApiException(403,"NOT_OWNER","본인의 기록만 이용할 수 있어요.");
    return student;
  }

  private Object result(String student) {
    return Map.of("data", Map.of("studentId",student), "meta",Map.of("apiVersion","1.0"));
  }

  @PostMapping(value="/login", consumes="application/json")
  Object login(@RequestBody Map<String,String> input, HttpServletRequest req) {
    String id = input.get("studentId"), password = input.get("password");
    if (id == null || password == null) throw new ApiException(400,"INVALID_LOGIN","아이디와 비밀번호가 필요합니다.");
    accounts.authenticate(id,password);
    var previous = req.getSession(false);
    if (previous != null) previous.invalidate();
    var session = req.getSession(true);
    session.setMaxInactiveInterval(1800);
    session.setAttribute(KEY,id);
    return result(id);
  }

  @GetMapping("/me")
  Object me(HttpServletRequest req) { return result(require(req,null)); }

  @PostMapping(value="/logout", consumes="application/json")
  Object logout(HttpServletRequest req) {
    var student = require(req,null);
    req.getSession(false).invalidate();
    return result(student);
  }
}
