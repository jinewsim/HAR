package kr.ac.hansung.har.academic;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class AcademicHandoffTest {
  @Autowired MockMvc mvc;
  @Autowired ObjectMapper mapper;

  private JsonNode example() throws Exception {
    try (var input = getClass().getResourceAsStream("/student-profile.json")) {
      return mapper.readTree(input);
    }
  }

  @Test
  void standardServerKeepsDemoDisabledAndReturnsTheSharedStudentsProgress() throws Exception {
    mvc.perform(get("/student-demo")).andExpect(status().isNotFound());
    var response = mvc.perform(post("/api/v1/advice").contentType(MediaType.APPLICATION_JSON)
        .content(example().toString())).andExpect(status().isOk())
        .andExpect(jsonPath("$.meta.apiVersion").value("1.1")).andReturn().getResponse();
    var data = mapper.readTree(response.getContentAsByteArray()).required("data");
    try (var input = getClass().getResourceAsStream("/analysis-result.json")) {
      assertEquals(mapper.readTree(input).required("experience"), data.at("/analysis/experience"));
    }
    assertEquals(Set.of("analysis", "roadmap", "graduation", "points", "pointPlan", "projection"),
        data.properties().stream().map(Map.Entry::getKey).collect(java.util.stream.Collectors.toSet()));
    assertEquals(54, data.at("/analysis/credits").asInt());
    assertEquals(54, data.at("/graduation/requirements/0/value").asInt());
    assertEquals(0, data.required("points").required("total").intValue());
    assertEquals(800, data.at("/points/remaining").intValue());
    assertEquals(5, data.at("/roadmap/terms").size());
    assertEquals("web", data.at("/roadmap/primary").asText());
    assertEquals("data", data.at("/roadmap/secondary").asText());
    Set<String> completed = new HashSet<>();
    data.at("/analysis/completed").forEach(course -> completed.add(course.asText()));
    assertEquals(9, completed.size());
    for (var term : data.at("/roadmap/terms")) {
      for (var course : term.required("courses")) {
        assertFalse(completed.contains(course.asText()));
      }
    }
  }

  @Test
  void sharedRecordAndPointErrorsUseTheExistingEnvelope() throws Exception {
    for (String field : List.of("course", "grade", "semester", "unit")) {
      var body = example();
      ((ObjectNode) body.at("/state/records/0")).put(field, "unknown");
      invalid(body);
    }
    var body = example();
    ((ObjectNode) body.required("state")).putArray("pointEntries").addObject()
        .put("id", "demo").put("name", "예시").put("term", "20263")
        .put("points", 10).put("approved", true);
    invalid(body);
    mvc.perform(post("/api/v1/advice").contentType(MediaType.APPLICATION_JSON).content("{"))
        .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("MALFORMED_JSON"));
  }

  private void invalid(JsonNode body) throws Exception {
    mvc.perform(post("/api/v1/advice").contentType(MediaType.APPLICATION_JSON).content(body.toString()))
        .andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.status").value(422))
        .andExpect(jsonPath("$.code").value("INVALID_STATE"))
        .andExpect(jsonPath("$.message").isNotEmpty());
  }
}
