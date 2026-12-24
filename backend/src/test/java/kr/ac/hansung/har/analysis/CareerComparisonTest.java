package kr.ac.hansung.har.analysis;

import static org.junit.jupiter.api.Assertions.*;

import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.ObjectNode;
import kr.ac.hansung.har.advisor.AdvisorService;
import kr.ac.hansung.har.api.ApiException;
import kr.ac.hansung.har.catalog.CatalogService;
import org.junit.jupiter.api.Test;

class CareerComparisonTest {
  @Test
  void sameStudentChangesTargetsOnlyAndHandlesEmptyHistory() throws Exception {
    var mapper = new ObjectMapper();
    var service = new AdvisorService(new CatalogService(mapper, "classpath:catalog.json"));
    ObjectNode request;
    try (var in = getClass().getResourceAsStream("/student-profile.json")) {
      request = (ObjectNode) mapper.readTree(in);
    }
    var state = (ObjectNode) request.required("state");
    state.putObject("enrollment").put("primary", "data").put("secondary", "web")
        .put("source", "manual").put("confirmedAt", "2026-12-01T00:00:00Z");
    String[] jobs = {"data", "ai", "frontend"};
    int[][] gaps = {{0,55,0,27,47},{14,47,19,25,47},{14,15,0,53,52}};
    for (int i = 0; i < jobs.length; i++) {
      state.put("job", jobs[i]);
      var result = service.compute("analysis", request);
      assertArrayEquals(new int[]{76,35,76,35,28}, mapper.treeToValue(result.required("scores"), int[].class));
      assertArrayEquals(gaps[i], mapper.treeToValue(result.required("gaps"), int[].class));
      assertEquals(286, result.required("totalHours").asInt());
    }
    var before = service.compute("analysis",request);
    state.putArray("activities").addObject().put("id","demo").put("name","비교과")
        .put("hours",8).put("date","2026-09-01").put("track","all")
        .putArray("skills").add(40).add(40).add(40).add(40).add(40);
    var after = service.compute("analysis",request);
    for (String field : new String[]{"scores","gaps","readiness","tracks"})
      assertEquals(before.required(field),after.required(field));
    assertEquals(294,after.required("totalHours").asInt());
    state.putArray("records");
    var empty = service.compute("analysis", request);
    assertEquals(0, empty.required("completed").size());
    assertArrayEquals(new int[5], mapper.treeToValue(empty.required("scores"), int[].class));
    state.put("job", "unknown");
    assertThrows(ApiException.class, () -> service.compute("analysis", request));
  }
}
