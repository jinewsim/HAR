package kr.ac.hansung.har.analysis;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class AnalysisDataTest {
  @Autowired MockMvc mvc;
  @Autowired ObjectMapper mapper;

  JsonNode file(String name) throws Exception {
    return mapper.readTree(Files.readString(Path.of("../data/analysis/" + name)));
  }

  JsonNode data(String url, Object... values) throws Exception {
    return mapper
        .readTree(
            mvc.perform(get(url, values))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString(StandardCharsets.UTF_8))
        .path("data");
  }

  @Test
  void everyCourseMatchesTheDataFileWithoutPracticeCandidates() throws Exception {
    JsonNode source = file("course-areas.json").path("courses");
    int seen = 0;
    for (int page = 1; page <= 12; page++)
      for (JsonNode row : data("/api/v1/course-areas?pageSize=100&page=" + page).path("items")) {
        var expected =
            (com.fasterxml.jackson.databind.node.ObjectNode)
                source.path(row.path("id").asText()).deepCopy();
        expected.remove("practiceCandidates");
        expected.set("id", row.get("id"));
        assertEquals(expected, row);
        seen++;
      }
    assertEquals(source.size(), seen);
  }

  @Test
  void coursesCanBeFilteredByRecordTrackAndArea() throws Exception {
    JsonNode found = data("/api/v1/course-areas?ids=hsu-P010184, hsu-M020028,hsu-none");
    assertEquals(2, found.path("total").asInt());
    JsonNode track = data("/api/v1/course-areas?track=data&area={a}", "컴퓨터와 전자공학");
    assertTrue(track.path("total").asInt() > 0);
    for (JsonNode row : track.path("items"))
      assertEquals("컴퓨터와 전자공학", row.path("primary").asText());
    assertTrue(
        track.path("total").asInt() < data("/api/v1/course-areas?track=data").path("total").asInt());
    JsonNode hold = data("/api/v1/course-areas/hsu-M020028");
    assertEquals("on_hold", hold.path("status").asText());
    assertTrue(hold.has("primary") && hold.path("primary").isNull());
  }

  @Test
  void fieldsLeadToEveryJob() throws Exception {
    JsonNode fields = data("/api/v1/career-fields");
    assertEquals(file("field-jobs.json").path("status"), fields.path("status"));
    assertEquals(10, fields.path("items").size());
    Set<String> reached = new HashSet<>();
    for (JsonNode field : fields.path("items")) {
      List<String> ids = new ArrayList<>(), listed = new ArrayList<>();
      field.path("jobIds").forEach(id -> ids.add(id.asText()));
      data("/api/v1/career-jobs?field=" + field.path("id").asText())
          .forEach(job -> listed.add(job.path("id").asText()));
      assertFalse(ids.isEmpty());
      assertEquals(ids, listed);
      reached.addAll(ids);
    }
    JsonNode jobs = data("/api/v1/career-jobs");
    assertEquals(file("jobs.json").path("jobs"), jobs);
    assertEquals(jobs.size(), reached.size());
  }

  @Test
  void unknownIdsAndBadPagesHaveDocumentedErrors() throws Exception {
    mvc.perform(get("/api/v1/course-areas/hsu-none"))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("COURSE_NOT_FOUND"));
    mvc.perform(get("/api/v1/career-jobs?field=none"))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("FIELD_NOT_FOUND"));
    mvc.perform(get("/api/v1/course-areas?track=none"))
        .andExpect(jsonPath("$.code").value("TRACK_NOT_FOUND"));
    mvc.perform(get("/api/v1/course-areas?pageSize=101"))
        .andExpect(jsonPath("$.code").value("INVALID_PAGINATION"));
  }
}
