package kr.ac.hansung.har.student;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.Map;
import jakarta.servlet.http.HttpServletRequest;
import kr.ac.hansung.har.auth.StudentAuth;
import kr.ac.hansung.har.api.ApiException;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.*;

@RestController
@Profile("student-demo")
@RequestMapping("/api/v1/students/{student}/records")
final class StudentRecordsController {
  private final DemoStudentStore store;

  StudentRecordsController(DemoStudentStore store) { this.store = store; }

  @GetMapping
  Object get(@PathVariable String student, HttpServletRequest req) {
    StudentAuth.require(req,student);
    return response(student, store.load(student));
  }

  @PostMapping(consumes = "application/json")
  Object save(@PathVariable String student, @RequestBody JsonNode body, HttpServletRequest req) {
    StudentAuth.require(req,student);
    var revision = body.path("revision");
    if (!revision.isIntegralNumber() || !revision.canConvertToLong() || revision.longValue() < 0
        || !body.path("state").isObject())
      throw new ApiException(422, "INVALID_STATE", "조회한 revision과 state가 필요합니다.");
    return response(student, store.replace(student, body.path("state"), revision.longValue()));
  }

  private Object response(String student, DemoStudentStore.View view) {
    var advice = view.advice();
    return Map.of("meta", Map.of("apiVersion", "1.0", "basis", "HAR rule-based prototype"),
        "data", Map.of("studentId", student, "revision", view.revision(), "state", view.state(),
            "graduation", advice.required("graduation"), "points", advice.required("points"),
            "policy", view.academic().policy(), "academicAudit", view.academic().audit()));
  }
}
