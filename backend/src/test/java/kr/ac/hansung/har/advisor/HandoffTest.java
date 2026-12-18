package kr.ac.hansung.har.advisor;

import static org.junit.jupiter.api.Assertions.*;

import com.fasterxml.jackson.databind.*;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

class HandoffTest {
  private final ObjectMapper mapper = new ObjectMapper();

  private JsonNode load(String name) throws Exception {
    try (var stream = getClass().getResourceAsStream("/" + name + ".json")) {
      return mapper.readTree(stream);
    }
  }

  @Test
  void sharedStudentProducesDocumentedAnalysisAndRoadmap() throws Exception {
    var state = load("student-profile").required("state");
    var result = new NativeAdvisorEngine(load("catalog"), state, LocalDate.of(2026, 12, 1))
        .compute("advice");
    for (String section : new String[]{"analysis", "roadmap"}) {
      var expected = load(section + "-result");
      var actual = result.required(section);
      if (section.equals("analysis")) {
        for (JsonNode track : actual.required("tracks"))
          ((com.fasterxml.jackson.databind.node.ObjectNode) track).retain("id", "fit", "priority");
      }
      NativeParityTest.compare(expected, actual, section);
    }
  }
}
