package kr.ac.hansung.har.student;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.net.URI;
import kr.ac.hansung.har.auth.StudentAuth;
import java.nio.charset.StandardCharsets;
import java.util.*;
import kr.ac.hansung.har.api.ApiException;
import kr.ac.hansung.har.catalog.CatalogService;
import org.springframework.context.annotation.Profile;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.*;
import org.springframework.http.converter.FormHttpMessageConverter;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.util.HtmlUtils;

/** Opt-in HTML demonstration only. No changes to the frontend's v1 JSON contract. */
@RestController
@Profile("student-demo")
@RequestMapping("/student-demo")
final class DemoStudentController {
  private final DemoStudentStore store;
  private final JsonNode tracks;
  private final Map<String, String> courseNames = new HashMap<>();
  private final String template;

  DemoStudentController(DemoStudentStore store, CatalogService catalog) throws IOException {
    this.store = store;
    tracks = catalog.snapshot().required("tracks");
    for (JsonNode course : catalog.snapshot().required("courses")) {
      courseNames.put(course.required("id").asText(), course.required("name").asText());
    }
    template = new ClassPathResource("student-demo/page.html").getContentAsString(StandardCharsets.UTF_8);
  }

  @GetMapping(produces = MediaType.TEXT_HTML_VALUE)
  Object show(@RequestParam(required=false) String student, HttpServletRequest req) {
    if (StudentAuth.current(req) == null)
      return ResponseEntity.status(HttpStatus.FOUND).location(URI.create("/login")).build();
    student = StudentAuth.require(req,student);
    var view = store.load(student);
    JsonNode state = view.state(), advice = view.advice();
    String college = state.required("homeUnit").asText();
    String trackNames = "트랙 탐색 단계 (재학 트랙 미확정)";
    if (state.hasNonNull("enrollment")) {
      JsonNode enrollment = state.get("enrollment");
      JsonNode first = tracks.required(enrollment.required("primary").asText());
      JsonNode second = tracks.required(enrollment.required("secondary").asText());
      college = first.required("college").asText();
      trackNames = first.required("name").asText()
          + (enrollment.get("primary").equals(enrollment.get("secondary"))
              ? " (심화·단일전공)" : " + " + second.required("name").asText());
    }
    int semester = state.required("semester").asInt();
    StringBuilder nav = new StringBuilder();
    for (String id : DemoStudentStore.IDS) {
      nav.append("<a href=\"").append(student.equals(id) ? "/student-demo" : "/login?student=" + id).append("\"")
          .append(student.equals(id) ? " aria-current=\"page\"" : "").append(">")
          .append(escape(store.label(id))).append("</a>");
    }
    var labels = new HashMap<>(courseNames);
    for (var course : state.path("schoolCourses"))
      labels.put(course.required("id").asText(), course.required("name").asText());
    StringBuilder rows = new StringBuilder();
    for (JsonNode record : state.required("records")) {
      String course = record.required("course").asText();
      rows.append("<label>").append(escape(labels.getOrDefault(course, course)))
          .append(record.path("semester").asInt() == state.path("semester").asInt() - 1 ? "<small>직전 학기</small>" : "")
          .append("<select name=\"").append(escape(course)).append("\">");
      for (String grade : List.of("A+", "A", "B+", "B", "C+", "C", "D+", "D", "P", "F", "NP")) {
        rows.append("<option").append(grade.equals(record.path("grade").asText()) ? " selected" : "")
            .append(">").append(grade).append("</option>");
      }
      rows.append("</select></label>");
    }
    var result = view.academic();
    var previous = result.policy().previous();
    var limit = result.policy().limit();
    var audit = result.audit();
    StringBuilder checklist = new StringBuilder();
    for (var row : audit.path("checks")) {
      String status = row.required("status").asText();
      checklist.append("<li>").append(escape(row.required("name").asText()))
          .append("<b class=\"").append(status.equals("미이수") ? "gap" : "done").append("\">")
          .append(status).append("</b></li>");
    }
    StringBuilder areas = new StringBuilder();
    for (var row : audit.path("distribution"))
      areas.append("<li>").append(escape(row.required("name").asText())).append("<b>")
          .append(row.required("credits").asInt()).append("학점</b></li>");
    return template.replace("{{nav}}", nav)
        .replace("{{year}}", state.required("entryYear").asText())
        .replace("{{gpa}}", previous.gpa() == null ? "산정 제외" : String.format(Locale.ROOT, "%.2f", previous.gpa()))
        .replace("{{registered}}", String.valueOf(previous.registeredCredits()))
        .replace("{{graded}}", String.valueOf(previous.gradedCredits()))
        .replace("{{limit}}", String.valueOf(limit.maximum()))
        .replace("{{reason}}", limit.reason())
        .replace("{{checks}}", checklist)
        .replace("{{areas}}", areas.length() == 0 ? "<li>인정된 영역 기록 없음</li>" : areas)
        .replace("{{degreeGap}}", audit.required("degreeGap").decimalValue().stripTrailingZeros().toPlainString())
        .replace("{{earned}}", audit.required("earned").decimalValue().stripTrailingZeros().toPlainString())
        .replace("{{target}}", audit.required("target").decimalValue().stripTrailingZeros().toPlainString())
        .replace("{{requiredDone}}", audit.required("requiredDone").decimalValue().stripTrailingZeros().toPlainString())
        .replace("{{required}}", audit.required("required").decimalValue().stripTrailingZeros().toPlainString())
        .replace("{{electiveDone}}", audit.required("electiveDone").decimalValue().stripTrailingZeros().toPlainString())
        .replace("{{elective}}", audit.required("elective").decimalValue().stripTrailingZeros().toPlainString())
        .replace("{{areaCount}}", audit.required("areaCount").decimalValue().stripTrailingZeros().toPlainString())
        .replace("{{areaTarget}}", audit.required("areaTarget").decimalValue().stripTrailingZeros().toPlainString())
        .replace("{{minimumGap}}", audit.required("minimumGap").decimalValue().stripTrailingZeros().toPlainString())
        .replace("{{reserved}}", audit.required("reserved").decimalValue().stripTrailingZeros().toPlainString())
        .replace("{{majorLimit}}", audit.required("majorLimit").decimalValue().stripTrailingZeros().toPlainString())
        .replace("{{id}}", student)
        .replace("{{name}}", escape(state.required("name").asText()))
        .replace("{{college}}", escape(college))
        .replace("{{term}}", ((semester + 1) / 2) + "학년 " + ((semester - 1) % 2 + 1) + "학기")
        .replace("{{tracks}}", escape(trackNames))
        .replace("{{status}}", view.saved() ? "MySQL에 저장된 기록" : "MySQL에 등록된 가상 예제")
        .replace("{{credits}}", advice.at("/analysis/credits").decimalValue().stripTrailingZeros().toPlainString())
        .replace("{{points}}", advice.at("/points/total").decimalValue().stripTrailingZeros().toPlainString())
        .replace("{{pending}}", advice.at("/points/pending").decimalValue().stripTrailingZeros().toPlainString())
        .replace("{{revision}}", Long.toString(view.revision()))
        .replace("{{workshop}}", DemoStudentStore.workshop(state) == null ? "" :
            "<label>진로 워크숍 승인 포인트<input type=\"number\" name=\"points\" min=\"0\" max=\"200\" required value=\""
            + DemoStudentStore.workshop(state).required("points").asInt() + "\"></label>")
        .replace("{{courses}}", rows);
  }

  @PostMapping(value = "/{student}", consumes = MediaType.APPLICATION_FORM_URLENCODED_VALUE)
  ResponseEntity<Void> save(@PathVariable String student,
      HttpServletRequest request) throws IOException {
    StudentAuth.require(request,student);
    String origin = request.getScheme() + "://" + request.getHeader("Host");
    if (!origin.equals(request.getHeader("Origin"))) {
      throw new ApiException(403, "ORIGIN_DENIED", "시연 페이지에서 저장해 주세요.");
    }
    // LocalRequestFilter buffers the body before Tomcat can parse form parameters.
    // Read the bounded stream directly instead of relying on the servlet parameter map.
    var form = new FormHttpMessageConverter().read(null, new HttpInputMessage() {
      public HttpHeaders getHeaders() {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);
        return headers;
      }

      public java.io.InputStream getBody() throws IOException {
        return request.getInputStream();
      }
    });
    if (form.values().stream().anyMatch(values -> values.size() != 1)) {
      throw new ApiException(422, "INVALID_STATE", "중복된 입력이 있습니다.");
    }
    store.save(student, form.toSingleValueMap());
    return ResponseEntity.status(HttpStatus.SEE_OTHER)
        .location(URI.create("/student-demo?student=" + student)).build();
  }

  private static String escape(String value) {
    return HtmlUtils.htmlEscape(value, "UTF-8");
  }
}
