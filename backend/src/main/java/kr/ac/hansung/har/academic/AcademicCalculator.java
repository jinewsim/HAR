package kr.ac.hansung.har.academic;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.HashMap;
import java.util.Map;
import kr.ac.hansung.har.catalog.CatalogService;
import org.springframework.stereotype.Service;

@Service
public final class AcademicCalculator {
  private final Map<String, JsonNode> catalog = new HashMap<>();

  public AcademicCalculator(CatalogService service) {
    for (String key : new String[]{"courses", "legacyCourses"})
      for (var course : service.snapshot().path(key))
        catalog.put(course.required("id").asText(), course);
  }

  /** Use only after AdvisorService has validated the state and computed graduation. */
  public record Result(CreditPolicy.Evaluation policy, ObjectNode audit) {}

  public Result calculate(JsonNode state, JsonNode graduation, JsonNode evidence) {
    var courses = new HashMap<>(catalog);
    for (var course : state.path("schoolCourses"))
      courses.put(course.required("id").asText(), course);
    var policy = CreditPolicy.evaluate(state, courses);
    var audit = GeneralEducation.audit(state, graduation, evidence, policy.limit().maximum());
    return new Result(policy, audit);
  }
}
