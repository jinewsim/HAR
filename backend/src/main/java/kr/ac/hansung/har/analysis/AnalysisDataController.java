package kr.ac.hansung.har.analysis;

import java.util.Map;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
public class AnalysisDataController {
  private final AnalysisData data;

  public AnalysisDataController(AnalysisData data) {
    this.data = data;
  }

  private Map<String, Object> ok(Object value) {
    return Map.of(
        "data",
        value,
        "meta",
        Map.of("apiVersion", "1.0", "basis", "HAR course classification " + data.version()));
  }

  @GetMapping("/course-areas")
  public Object courses(
      @RequestParam(defaultValue = "") String ids,
      @RequestParam(defaultValue = "") String track,
      @RequestParam(defaultValue = "") String area,
      @RequestParam(defaultValue = "") String q,
      @RequestParam(defaultValue = "1") int page,
      @RequestParam(defaultValue = "50") int pageSize) {
    return ok(data.courses(ids, track, area, q, page, pageSize));
  }

  @GetMapping("/course-areas/{id}")
  public Object course(@PathVariable String id) {
    return ok(data.course(id));
  }

  @GetMapping("/career-fields")
  public Object fields() {
    return ok(data.fields());
  }

  @GetMapping("/career-jobs")
  public Object jobs(@RequestParam(defaultValue = "") String field) {
    return ok(data.jobs(field));
  }
}
