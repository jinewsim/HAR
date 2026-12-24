package kr.ac.hansung.har.recommendation;

import static org.junit.jupiter.api.Assertions.*;

import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.*;
import java.util.*;
import kr.ac.hansung.har.advisor.AdvisorService;
import kr.ac.hansung.har.catalog.CatalogService;
import org.junit.jupiter.api.Test;

class RoadmapPlannerTest {
  private final ObjectMapper mapper = new ObjectMapper();

  private JsonNode load(String path) throws Exception {
    try (var stream = getClass().getResourceAsStream(path)) {
      return mapper.readTree(stream);
    }
  }

  // 공개 계산 경로(AdvisorService → NativeAdvisorEngine → RoadmapPlanner)로 확인한다.
  private AdvisorService service;

  private JsonNode advice(JsonNode catalog, JsonNode state) throws Exception {
    if (service == null)
      service = new AdvisorService(new CatalogService(mapper, "classpath:catalog.json"));
    return service.compute("advice", mapper.createObjectNode().set("state", state));
  }

  private static Set<String> planned(JsonNode roadmap) {
    Set<String> out = new LinkedHashSet<>();
    for (JsonNode term : roadmap.path("terms"))
      for (JsonNode id : term.path("courses")) out.add(id.asText());
    return out;
  }

  private static String name(JsonNode course) {
    return course.path("name").asText().replaceAll("\\s", "").toLowerCase(Locale.ROOT);
  }

  @Test
  void changingTheJobChangesCoursesButKeepsEnrolledTracks() throws Exception {
    JsonNode catalog = load("/catalog.json");
    String[][] cases = {{"it", "data", "ai"}, {"business", "management", "finance"}, {"design", "visual", "culture"}};
    for (String[] c : cases) {
      ObjectNode state = (ObjectNode) load("/student-demo/" + c[0] + ".json").path("state").deepCopy();
      state.put("job", c[1]);
      JsonNode before = advice(catalog, state).path("roadmap");
      state.put("job", c[2]);
      JsonNode after = advice(catalog, state).path("roadmap");
      assertEquals(state.path("enrollment").path("primary").asText(), after.path("primary").asText(), c[0]);
      assertEquals(before.path("primary"), after.path("primary"), c[0]);
      assertEquals(before.path("secondary"), after.path("secondary"), c[0]);
      assertNotEquals(planned(before), planned(after), c[0] + ": " + c[1] + " → " + c[2]);
    }
  }

  @Test
  void plansNeverRepeatCompletedOrSameNameCoursesOrExceedTheLimit() throws Exception {
    JsonNode catalog = load("/catalog.json");
    Map<String, JsonNode> courses = new HashMap<>();
    for (JsonNode course : catalog.path("courses")) courses.put(course.path("id").asText(), course);
    for (String student : List.of("it", "business", "design"))
      for (Iterator<String> jobs = catalog.path("jobs").fieldNames(); jobs.hasNext(); ) {
        String job = jobs.next();
        for (int limit : new int[] {6, 12, 18}) {
          ObjectNode state = (ObjectNode) load("/student-demo/" + student + ".json").path("state").deepCopy();
          state.put("job", job).put("creditLimit", limit);
          JsonNode result = advice(catalog, state);
          Set<String> ids = new HashSet<>(), names = new HashSet<>();
          for (JsonNode id : result.path("analysis").path("completed"))
            if (courses.containsKey(id.asText())) names.add(name(courses.get(id.asText())));
          result.path("analysis").path("completed").forEach(id -> ids.add(id.asText()));
          String label = student + "/" + job + "/" + limit;
          for (JsonNode term : result.path("roadmap").path("terms")) {
            double sum = 0;
            for (JsonNode id : term.path("courses")) {
              JsonNode course = courses.get(id.asText());
              assertNotNull(course, label);
              assertTrue(ids.add(id.asText()), label + " 중복 " + id.asText());
              assertTrue(names.add(name(course)), label + " 동명 " + course.path("name").asText());
              String unit = term.path("units").path(id.asText()).asText();
              assertTrue(
                  unit.equals(result.path("roadmap").path("primary").asText())
                      || unit.equals(result.path("roadmap").path("secondary").asText()),
                  label);
              sum += course.path("credits").asDouble();
            }
            assertEquals(sum, term.path("credits").asDouble(), 1e-9, label);
            assertTrue(sum <= limit, label + " 학점 초과");
          }
        }
      }
  }
}
