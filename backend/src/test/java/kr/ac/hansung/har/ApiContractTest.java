package kr.ac.hansung.har;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.nio.file.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class ApiContractTest {
  @Autowired MockMvc mvc;
  @Autowired ObjectMapper mapper;

  String body() throws Exception {
    return Files.readString(Path.of("../docs/api/examples/advice-request.json"));
  }

  @Test
  void publicCatalogHasVerifiedCoverage() throws Exception {
    mvc.perform(get("/api/v1/catalog"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.counts.units").value(82))
        .andExpect(jsonPath("$.data.counts.courses").value(1123));
  }

  @Test
  void paginationAndUnknownTrackHaveDocumentedErrors() throws Exception {
    mvc.perform(get("/api/v1/tracks?page=0"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("INVALID_PAGINATION"));
    mvc.perform(get("/api/v1/tracks/no-such-track")).andExpect(status().isNotFound());
    mvc.perform(get("/api/v1/courses?page=bad")).andExpect(status().isBadRequest());
  }

  @Test
  void realEngineAcceptsSyntheticStateAndReturnsAllAdvice() throws Exception {
    mvc.perform(post("/api/v1/advice").contentType(MediaType.APPLICATION_JSON).content(body()))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.analysis.credits").value(0))
        .andExpect(jsonPath("$.data.analysis.completed").isArray())
        .andExpect(jsonPath("$.data.roadmap.primary").value("vr"))
        .andExpect(jsonPath("$.data.points.total").value(0));
  }

  @Test
  void brokenJsonAndInvalidStateAreDifferentErrors() throws Exception {
    mvc.perform(post("/api/v1/analysis").contentType(MediaType.APPLICATION_JSON).content("{"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("MALFORMED_JSON"));
    mvc.perform(
            post("/api/v1/analysis")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"state\":{}}"))
        .andExpect(status().isUnprocessableEntity())
        .andExpect(jsonPath("$.code").value("INVALID_STATE"));
  }

  @Test
  void malformedSchoolCoursesReturnInvalidState() throws Exception {
    ObjectNode request = (ObjectNode) mapper.readTree(body());
    for (JsonNode bad : java.util.List.of(mapper.valueToTree("bad"), mapper.readTree("[123]"))) {
      ((ObjectNode) request.get("state")).set("schoolCourses", bad);
      mvc.perform(post("/api/v1/advice").contentType(MediaType.APPLICATION_JSON).content(request.toString()))
          .andExpect(status().isUnprocessableEntity())
          .andExpect(jsonPath("$.code").value("INVALID_STATE"));
    }
  }

  @Test
  void invalidPreviewTermAndOversizedSourceReturnInvalidInput() throws Exception {
    ObjectNode request = (ObjectNode) mapper.readTree(body());
    ObjectNode capture = (ObjectNode) mapper.readTree(
        Files.readString(Path.of("../docs/api/examples/school-capture.json")));
    request.set("capture", capture);
    var invalidTerm = request.deepCopy().put("defaultTerm", "2026");
    var numericTerm = request.deepCopy().put("defaultTerm", 20261);
    var objectTerm = request.deepCopy();
    objectTerm.putObject("defaultTerm");
    String prefix = "https://info.hansung.ac.kr/";
    capture.put("source", prefix + "a".repeat(1001 - prefix.length()));
    for (var bad : java.util.List.of(invalidTerm, numericTerm, objectTerm, request)) {
      mvc.perform(post("/api/v1/imports/preview").contentType(MediaType.APPLICATION_JSON).content(bad.toString()))
          .andExpect(status().isUnprocessableEntity())
          .andExpect(jsonPath("$.code").value("INVALID_INPUT"));
    }
  }

  @Test
  void crossOriginAndOversizedInputsAreRejected() throws Exception {
    mvc.perform(
            post("/api/v1/analysis")
                .header("Origin", "https://example.com")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body()))
        .andExpect(status().isForbidden());
    mvc.perform(
            post("/api/v1/analysis")
                .contentType(MediaType.APPLICATION_JSON)
                .content(" ".repeat(2097153)))
        .andExpect(status().isPayloadTooLarge());
  }

  @Test
  void schemaRouteAndStatelessSemanticsAreExplicit() throws Exception {
    mvc.perform(get("/api/openapi.json"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.openapi").value("3.1.0"));
    mvc.perform(get("/api/v1/health"))
        .andExpect(jsonPath("$.data.storage").value("browser-local"))
        .andExpect(jsonPath("$.data.schoolApiConnected").value(false));
  }

  @Test
  void allReadAndComputeEndpointsRespond() throws Exception {
    for (String route :
        new String[] {
          "/health", "/catalog", "/tracks", "/tracks/vr", "/courses?track=vr", "/programs",
          "/course-areas", "/career-fields", "/career-jobs"
        }) mvc.perform(get("/api/v1" + route)).andExpect(status().isOk());
    for (String route : new String[] {"/analysis", "/roadmaps", "/graduation"})
      mvc.perform(post("/api/v1" + route).contentType(MediaType.APPLICATION_JSON).content(body()))
          .andExpect(status().isOk());
  }

  @Test
  void importPreviewDoesNotApplyOrStoreRecords() throws Exception {
    JsonNode request = mapper.readTree(body());
    ((com.fasterxml.jackson.databind.node.ObjectNode) request)
        .set(
            "capture",
            mapper.readTree(Files.readString(Path.of("../docs/api/examples/school-capture.json"))));
    mvc.perform(
            post("/api/v1/imports/preview")
                .contentType(MediaType.APPLICATION_JSON)
                .content(request.toString()))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.courses[0].selected").value(true));
    mvc.perform(post("/api/v1/analysis").contentType(MediaType.APPLICATION_JSON).content(body()))
        .andExpect(jsonPath("$.data.credits").value(0));
  }
}
