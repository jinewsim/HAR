package kr.ac.hansung.har.student;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.nio.file.*;
import java.util.*;
import kr.ac.hansung.har.advisor.AdvisorService;
import kr.ac.hansung.har.api.ApiException;
import kr.ac.hansung.har.catalog.CatalogService;
import kr.ac.hansung.har.roadmap.PublicRoadmapService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.*;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@ActiveProfiles({"student-demo","student-db-test"})
@org.springframework.context.annotation.Import(TestStudentDatabase.class)
@AutoConfigureMockMvc
class DemoStudentTest {
  @TempDir static Path webDir;
  @DynamicPropertySource
  static void configure(DynamicPropertyRegistry props) {
    props.add("har.public-roadmaps-path", () -> webDir.resolve("public-roadmaps.json").toString());
    props.add("har.demo.credentials", () -> webDir.resolve("credentials.properties").toString());
    props.add("har.demo.directory", webDir::toString);
  }

  @Autowired kr.ac.hansung.har.academic.AcademicCalculator calculator;

  private kr.ac.hansung.har.academic.AcademicCalculator.Result calculate(DemoStudentStore.View view) {
    return calculator.calculate(view.state(), view.advice().required("graduation"), mapper.createObjectNode());
  }

  @Test void studentLimitsAndGeneralRequirements(@TempDir Path dir) throws Exception {
    var store = open(dir);
    for (var entry : Map.of("it", 21, "business", 18, "design", 15).entrySet()) {
      String id = entry.getKey();
      var result = calculate(store.load(id));
      var audit = result.audit();
      assertEquals(entry.getValue().intValue(), result.policy().limit().maximum());
      assertEquals(Map.of("it", 9, "business", 13, "design", 4).get(id).intValue(),
          audit.required("minimumGap").asInt());
      assertEquals(id.equals("design") ? 0 : 1, audit.required("missing").size());
      assertEquals(entry.getValue().intValue(), audit.required("reserved").asInt() + audit.required("majorLimit").asInt());
    }
  }

  @Test void savedGradeRecalculatesGpaLimitAndAreas(@TempDir Path dir) throws Exception {
    var store = open(dir);
    assertEquals(76.0 / 18, calculate(store.load("it")).policy().previous().gpa(), 1e-8);
    store.save("it", form(store, "it", Map.of("school-ea68","C","points","120")));
    var changed = calculate(open(dir).load("it"));
    assertEquals(68.5 / 18, changed.policy().previous().gpa(), 1e-8);
    assertEquals(18, changed.policy().limit().maximum());
    assertEquals(12, changed.audit().required("majorLimit").asInt());
    var fields = form(store, "it", Map.of("points","120"));
    for (var row : store.load("it").state().required("records"))
      if (row.required("semester").asInt() == 3) fields.put(row.required("course").asText(), "P");
    store.save("it", fields);
    assertNull(calculate(store.load("it")).policy().previous().gpa());
  }

  @Autowired MockMvc mvc;
  @Autowired AdvisorService advisor;
  @Autowired ObjectMapper mapper;

  @Test void individualGeneralGradesAreSavedAndCountedOnce(@TempDir Path dir) throws Exception {
    var store = open(dir);
    var student = store.load("it");
    assertEquals(12, student.state().required("records").size());
    var form = new HashMap<String,String>();
    for (var record : student.state().required("records")) {
      String category = record.path("category").asText();
      form.put(record.required("course").asText(), category.equals("선필교") || category.equals("교필")
          ? "NP" : record.required("grade").asText());
    }
    form.put("revision", Long.toString(student.revision()));
    form.put("points", "120");
    store.save("it", form);
    var saved = open(dir).load("it");
    assertEquals(0, calculate(saved).audit().required("areaCount").asInt());
    assertEquals(5, calculate(saved).audit().required("missing").size());
    assertEquals(14, saved.advice().at("/analysis/credits").asInt());
  }

  @Autowired kr.ac.hansung.har.analysis.AnalysisData analysisData;

  private DemoStudentStore open(Path dir) throws Exception {
    return new DemoStudentStore(mapper, advisor, calculator, analysisData, TestStudentDatabase.open(dir), dir.toString());
  }

  private Map<String, String> form(DemoStudentStore store, String id, Map<String,String> changes) {
    var fields = new HashMap<String,String>();
    for (var row : store.load(id).state().required("records"))
      fields.put(row.required("course").asText(), row.required("grade").asText());
    fields.put("revision", Long.toString(store.load(id).revision()));
    fields.putAll(changes);
    return fields;
  }

  private void totals(DemoStudentStore.View view, int credits, int approved, int pending) {
    var result = view.advice();
    assertEquals(credits, result.at("/analysis/credits").intValue());
    assertEquals(credits, result.at("/graduation/requirements/0/value").intValue());
    assertEquals(approved, result.at("/points/total").intValue());
    assertEquals(pending, result.at("/points/pending").intValue());
    assertEquals(800 - approved, result.at("/points/remaining").intValue());
    assertEquals(result.required("points"), result.at("/graduation/point"));
    assertEquals(view.state().at("/enrollment/primary"), result.at("/graduation/major/0/unit"));
    assertEquals(view.state().at("/enrollment/secondary"), result.at("/graduation/major/1/unit"));
  }

  @Test
  void threeStudentsCanSaveSwitchAndReopenIndependently(@TempDir Path dir) throws Exception {
    var store = open(dir);
    var it = store.load("it");
    assertFalse(it.saved());
    totals(it, 33, 120, 30);
    totals(store.load("business"), 24, 65, 15);
    totals(store.load("design"), 39, 95, 20);
    store.save("it", form(store, "it", Map.of("hsu-CTE0001", "F", "hsu-Y030003", "A", "hsu-V020002", "B+", "points", "155")));
    store.save("business", form(store, "business", Map.of("hsu-CTS0009", "A", "hsu-R010013", "P", "hsu-R010018", "A+", "points", "85")));
    store.save("design", form(store, "design", Map.of("hsu-CTA0017", "NP", "hsu-CTH0023", "A+", "hsu-T02C011", "A",
        "hsu-P010159", "B", "points", "0")));
    var reopened = open(dir);
    totals(reopened.load("design"), 36, 0, 20);
    totals(reopened.load("it"), 30, 155, 30);
    totals(reopened.load("business"), 27, 85, 15);
    assertTrue(reopened.load("it").saved());
    assertEquals("F", reopened.load("it").state().at("/records/0/grade").asText());
    assertEquals(0, reopened.load("it").advice().at("/graduation/major/0/basic").intValue());
    assertEquals(3, reopened.load("business").advice().at("/graduation/major/1/total").intValue());
  }

  @Test
  void swappedOrBrokenSaveCannotLeakOrBeOverwritten(@TempDir Path dir) throws Exception {
    var store = open(dir.resolve("reference"));
    var file = dir.resolve("it.json");
    for (String content : List.of("{", "{\"state\":" + store.load("business").state() + "}")) {
      Files.writeString(file, content);
      assertEquals(503, assertThrows(ApiException.class, () -> open(dir)).status);
      assertEquals(content, Files.readString(file));
    }
    assertThrows(ApiException.class, () -> store.load("../it"));
    totals(store.load("business"), 24, 65, 15);
  }

  @Test void migrationIsAtomicAndRunsOnce(@TempDir Path dir) throws Exception {
    var store = open(dir.resolve("reference"));
    var it = store.load("it").state();
    ((ObjectNode) it.at("/pointEntries/0")).put("points", 137);
    var legacy = dir.resolve("it.json");
    Files.writeString(legacy, mapper.writeValueAsString(Map.of("state", it)));
    Files.writeString(dir.resolve("design.json"), "{");
    assertThrows(ApiException.class, () -> open(dir));
    ((ObjectNode) it.at("/pointEntries/0")).put("points", 141);
    String original = mapper.writeValueAsString(Map.of("state", it));
    Files.writeString(legacy, original);
    Files.writeString(dir.resolve("design.json"), mapper.writeValueAsString(Map.of("state", store.load("design").state())));
    var imported = open(dir);
    totals(imported.load("it"), 33, 141, 30);
    imported.save("it", form(imported,"it",Map.of("points","142")));
    totals(open(dir).load("it"), 33, 142, 30);
    assertEquals(original, Files.readString(legacy));
  }

  private org.springframework.mock.web.MockHttpSession login(String id) throws Exception {
    var passwords = new Properties();
    try (var in = Files.newInputStream(webDir.resolve("credentials.properties"))) { passwords.load(in); }
    var result = mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
        .content(mapper.writeValueAsBytes(Map.of("studentId",id,"password",passwords.getProperty(id)))))
        .andExpect(status().isOk()).andExpect(jsonPath("$.data.studentId").value(id)).andReturn();
    return (org.springframework.mock.web.MockHttpSession)result.getRequest().getSession(false);
  }

  @Test void loginOwnershipAndLogout() throws Exception {
    mvc.perform(get("/student-demo")).andExpect(redirectedUrl("/login"));
    mvc.perform(get("/api/v1/students/it/records")).andExpect(status().isUnauthorized());
    mvc.perform(post("/api/v1/students/it/records").contentType(MediaType.APPLICATION_JSON).content("{}"))
        .andExpect(status().isUnauthorized());
    mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
        .content("{\"studentId\":\"it\",\"password\":\"wrong\"}")).andExpect(status().isUnauthorized());
    var session = login("it");
    mvc.perform(get("/api/v1/auth/me").session(session)).andExpect(jsonPath("$.data.studentId").value("it"));
    mvc.perform(get("/student-demo").session(session).header("Origin","http://localhost:8094")
        .with(r -> { r.setServerPort(8094); return r; })).andExpect(status().isOk());
    mvc.perform(get("/student-demo?student=business").session(session)).andExpect(status().isForbidden());
    mvc.perform(post("/student-demo/business").session(session).contentType(MediaType.APPLICATION_FORM_URLENCODED))
        .andExpect(status().isForbidden());
    mvc.perform(get("/api/v1/students/business/records").session(session)).andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("NOT_OWNER"));
    mvc.perform(post("/api/v1/students/business/records").session(session)
        .contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isForbidden());
    mvc.perform(post("/api/v1/auth/logout").session(session).header("Origin","https://example.org")
        .contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isForbidden());
    mvc.perform(post("/api/v1/auth/logout").session(session).contentType(MediaType.APPLICATION_JSON)
        .content("{}")).andExpect(status().isOk());
    assertTrue(session.isInvalid());
    mvc.perform(get("/api/v1/auth/me")).andExpect(status().isUnauthorized());
  }

  @Test void repeatedFailedLoginIsTemporarilyBlocked(@Autowired javax.sql.DataSource source) throws Exception {
    try {
    for (int i = 0; i < 6; i++) {
      mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
          .content("{\"studentId\":\"design\",\"password\":\"wrong\"}"))
          .andExpect(status().is(i < 5 ? 401 : 429));
    }
    } finally {
      try (var c = source.getConnection(); var q = c.prepareStatement(
          "UPDATE student_accounts SET failures=0,locked_until=0 WHERE student_id='design'")) {
        q.executeUpdate();
      }
    }
  }

  @Test void documentationAndAssets() throws Exception {
    for (var path : List.of("/login","/erd","/swagger-ui.html","/swagger-assets/swagger-ui.css","/swagger-assets/swagger-ui-bundle.js"))
      mvc.perform(get(path)).andExpect(status().isOk());
    String courses = "$.components.schemas.StoredState.properties.schoolCourses";
    mvc.perform(get("/v3/api-docs")).andExpect(status().isOk())
        .andExpect(jsonPath("$.components.schemas.StoredState.properties.roleId.type").value("string"))
        .andExpect(jsonPath(courses + ".maxItems").value(500))
        .andExpect(jsonPath(courses + ".items.properties.manual.type").value("boolean"))
        .andExpect(jsonPath(courses + ".items.properties.credits.type").value("integer"))
        .andExpect(jsonPath("$.paths['/api/v1/auth/login'].post").exists())
        .andExpect(jsonPath("$.paths['/api/v1/students/{student}/records'].get.security").isArray())
        .andExpect(jsonPath("$.paths['/api/v1/advice'].post").exists());
  }

  private ObjectNode fetch(String id) throws Exception {
    var response = mvc.perform(get("/api/v1/students/" + id + "/records").session(login(id)))
        .andExpect(status().isOk()).andExpect(jsonPath("$.meta.apiVersion").value("1.0"))
        .andExpect(jsonPath("$.data.studentId").value(id)).andReturn().getResponse();
    return (ObjectNode) mapper.readTree(response.getContentAsByteArray()).required("data");
  }

  @Test void allDemoYearsCalculateAndRender(@TempDir Path dir) throws Exception {
    var store = open(dir);
    var years = Map.of("it", 2, "business", 2, "design", 2, "freshman", 1, "junior", 3, "senior", 4);
    assertEquals(years.keySet(), Set.copyOf(DemoStudentStore.IDS));
    for (var id : DemoStudentStore.IDS) {
      var view = store.load(id);
      assertEquals(years.get(id) * 2, view.state().required("semester").asInt());
      var academic = calculate(view);
      assertTrue(academic.policy().previous().registeredCredits() <= 21);
      if (!DemoStudentStore.LEGACY_IDS.contains(id)) {
        assertEquals(id.equals("freshman") ? 19 : 21, academic.policy().limit().maximum(), id);
        if (years.get(id) >= 3) assertEquals(0, academic.audit().required("minimumGap").asInt(), id);
      }
      var html = mvc.perform(get("/student-demo").session(login(id))).andExpect(status().isOk())
          .andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
      assertTrue(html.contains(years.get(id) + "학년 2학기"), id);
      if (id.equals("freshman")) {
        assertFalse(view.state().has("enrollment"));
        assertEquals(17, view.advice().at("/analysis/credits").asInt());
        assertEquals(80, view.advice().at("/points/total").asInt());
        assertTrue(html.contains("컴퓨터공학부 · 1학년 2학기"));
        assertTrue(html.contains("트랙 탐색 단계"));
      }
    }
    totals(store.load("junior"), 82, 550, 0);
    totals(store.load("senior"), 121, 760, 0);
  }

  @Test void academicProfileIsReadOnly() throws Exception {
    var data = fetch("junior");
    var session = login("junior");
    for (var field : List.of("semester", "enrollment")) {
      var request = mapper.createObjectNode();
      request.set("revision", data.required("revision"));
      var state = (ObjectNode) data.required("state").deepCopy();
      request.set("state", state);
      if (field.equals("semester")) state.put("semester", 7);
      else ((ObjectNode) state.required("enrollment")).put("primary", "data");
      mvc.perform(post("/api/v1/students/junior/records").session(session)
          .contentType(MediaType.APPLICATION_JSON).content(request.toString()))
          .andExpect(status().is(422)).andExpect(jsonPath("$.code").value("INVALID_STATE"));
    }
  }

  private void submitFreshmanForm(DemoStudentStore store, org.springframework.mock.web.MockHttpSession session,
      String grade, String points) throws Exception {
    String form = form(store, "freshman", Map.of("hsu-CTE0002", grade, "points", points))
        .entrySet().stream().map(e -> e.getKey() + "=" + e.getValue().replace("+", "%2B"))
        .collect(java.util.stream.Collectors.joining("&"));
    mvc.perform(post("/student-demo/freshman").session(session).header("Origin", "http://localhost:8080")
        .header("Host", "localhost:8080").contentType(MediaType.APPLICATION_FORM_URLENCODED).content(form))
        .andExpect(status().isSeeOther()).andExpect(redirectedUrl("/student-demo?student=freshman"));
  }

  @Test void freshmanSavesWithoutEnrollment(@Autowired DemoStudentStore store) throws Exception {
    var session = login("freshman");
    submitFreshmanForm(store, session, "B", "95");
    var data = fetch("freshman");
    assertEquals("B", data.at("/state/records/0/grade").asText());
    assertEquals(95, data.at("/points/total").asInt());
    assertFalse(data.required("state").has("enrollment"));

    String url = "/api/v1/students/freshman/records";
    var request = mapper.createObjectNode();
    request.set("revision", data.required("revision"));
    request.set("state", data.required("state"));
    ((ObjectNode) request.at("/state/pointEntries/0")).put("points", 105);
    for (var enrollment : List.of(store.load("junior").state().required("enrollment"), mapper.nullNode())) {
      var bad = request.deepCopy();
      ((ObjectNode) bad.required("state")).set("enrollment", enrollment);
      mvc.perform(post(url).session(session).contentType(MediaType.APPLICATION_JSON).content(bad.toString()))
          .andExpect(status().is(422)).andExpect(jsonPath("$.code").value("INVALID_STATE"));
    }
    var state = (ObjectNode) request.required("state");
    var atLimit = mapper.createArrayNode().add("🚀".repeat(100)).add("  데이터  분석 ");
    for (int i = 2; i < 50; i++) atLimit.add("분야" + i);
    for (var invalid : List.of(mapper.getNodeFactory().textNode("변조"), mapper.nullNode(),
        mapper.createArrayNode().add(123), mapper.createArrayNode().add(""), mapper.createArrayNode().add("   "),
        mapper.createArrayNode().add("\u00A0"), mapper.createArrayNode().add("가".repeat(101)),
        mapper.createArrayNode().add("AI").add("AI"), mapper.createArrayNode().add("AI").add(" AI "),
        mapper.createArrayNode().add("데이터 분석").add("데이터\u00A0  분석"), atLimit.deepCopy().add("초과"))) {
      state.set("interests", invalid);
      mvc.perform(post(url).session(session).contentType(MediaType.APPLICATION_JSON).content(request.toString()))
          .andExpect(status().is(422)).andExpect(jsonPath("$.code").value("INVALID_STATE"));
    }
    state.remove("interests");
    for (var interests : List.of(state.path("interests"), mapper.createArrayNode().add("AI"),
        mapper.createArrayNode().add("서비스 기획"), mapper.createArrayNode(), atLimit)) {
      if (!interests.isMissingNode()) state.set("interests", interests);
      mvc.perform(post(url).session(session).contentType(MediaType.APPLICATION_JSON).content(request.toString()))
          .andExpect(status().isOk());
      var saved = fetch("freshman");
      assertEquals(state, saved.required("state"));
      assertEquals(105, saved.at("/points/total").asInt());
      assertFalse(saved.required("state").has("enrollment"));
      request.set("revision", saved.required("revision"));
    }

    submitFreshmanForm(store, session, "A", "105");
    var afterForm = fetch("freshman").required("state");
    assertEquals("A", afterForm.at("/records/0/grade").asText());
    assertEquals(atLimit, afterForm.required("interests"));
    assertFalse(afterForm.has("enrollment"));
  }

  private ObjectNode manualCourse() {
    return mapper.createObjectNode().put("id", "school-a1b2c3d4").put("code", "")
        .put("name", "글로벌 커뮤니케이션").put("credits", 2)
        .put("source", "https://info.hansung.ac.kr/").put("manual", true);
  }

  private ObjectNode saveFreshman(ObjectNode data, Integer credits) throws Exception {
    var request = mapper.createObjectNode();
    request.set("revision", data.required("revision"));
    request.set("state", data.required("state"));
    var response = mvc.perform(post("/api/v1/students/freshman/records").session(login("freshman"))
        .contentType(MediaType.APPLICATION_JSON).content(request.toString()));
    if (credits == null) {
      response.andExpect(status().is(422)).andExpect(jsonPath("$.code").value("INVALID_STATE"));
      return data;
    }
    response.andExpect(status().isOk())
        .andExpect(jsonPath("$.data.graduation.requirements[0].value").value(credits));
    return fetch("freshman");
  }

  @Test void manualSchoolCourseRoundTrip(@Autowired DemoStudentStore store) throws Exception {
    var before = fetch("freshman");
    assertEquals(17, before.at("/graduation/requirements/0/value").asInt());
    var data = before.deepCopy();
    var state = (ObjectNode) data.required("state");
    var courses = state.withArray("schoolCourses");
    int index = courses.size();
    courses.add(manualCourse());
    state.withArray("records").addObject().put("id", "manual-1").put("course", "school-a1b2c3d4")
        .put("grade", "A").put("semester", 1).put("hours", 0).put("category", "자율");
    data = saveFreshman(data, 19);
    assertEquals(state, data.required("state"));
    assertEquals(state, open(webDir).load("freshman").state());
    var advice = mapper.createObjectNode();
    advice.set("state", data.required("state"));
    mvc.perform(post("/api/v1/advice").contentType(MediaType.APPLICATION_JSON).content(advice.toString()))
        .andExpect(status().isOk());

    String path = "/state/schoolCourses/" + index;
    var edited = ((ObjectNode) data.at(path)).put("name", "글로벌 소통").put("credits", 3);
    data = saveFreshman(data, 20);
    assertEquals(edited, data.at(path));
    var session = login("freshman");
    submitFreshmanForm(store, session, "B+", before.at("/state/pointEntries/0/points").asText());
    data = fetch("freshman");
    assertEquals("B+", data.at("/state/records/0/grade").asText());
    assertEquals(edited, data.at(path));
    var html = mvc.perform(get("/student-demo").session(session)).andExpect(status().isOk())
        .andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
    assertTrue(html.contains("글로벌 소통"));

    ((ObjectNode) data.required("state")).withArray("schoolCourses").remove(index);
    saveFreshman(data, null);
    data.set("state", before.required("state"));
    assertEquals(before.required("state"), saveFreshman(data, 17).required("state"));
  }

  @Test void importedCourseReferencesAndEmptyLists() throws Exception {
    var before = fetch("freshman");
    var data = before.deepCopy();
    var state = (ObjectNode) data.required("state");
    state.putArray("records");
    var imported = manualCourse().put("code", "GEN0999");
    imported.remove("manual");
    String id = imported.required("id").asText();
    state.putArray("schoolCourses").add(imported);
    state.putArray("checked").add(id);
    data = saveFreshman(data, 0);
    assertEquals(imported, data.at("/state/schoolCourses/0"));
    state = (ObjectNode) data.required("state");
    state.putArray("schoolCourses");
    saveFreshman(data, null);

    state.putArray("checked");
    state.putArray("schoolCourses").add(imported);
    var plan = state.putArray("savedPlans").addObject().put("id", "school-plan").put("label", "교양")
        .put("job", "frontend").put("primary", "web").put("secondary", "mobile").put("track", "web")
        .put("creditLimit", 18).put("created", "2026-12-01T00:00:00Z").put("readiness", 40)
        .put("forecast", 60).put("totalCredits", 2);
    plan.putArray("terms").addObject().put("semester", 2).put("credits", 2).putArray("courses").add(id);
    data = saveFreshman(data, 0);
    state = (ObjectNode) data.required("state");
    state.putArray("schoolCourses");
    saveFreshman(data, null);

    state.putArray("savedPlans");
    data = saveFreshman(data, 0);
    assertEquals(mapper.createArrayNode(), data.at("/state/schoolCourses"));
    ((ObjectNode) data.required("state")).remove("schoolCourses");
    data = saveFreshman(data, 0);
    assertFalse(data.required("state").has("schoolCourses"));
    data.set("state", before.required("state"));
    saveFreshman(data, 17);
  }

  @Test void schoolCourseCountLimit() throws Exception {
    var before = fetch("freshman");
    var data = before.deepCopy();
    var courses = ((ObjectNode) data.required("state")).withArray("schoolCourses");
    while (courses.size() < 500)
      courses.add(manualCourse().put("id", "school-" + Integer.toHexString(courses.size())));
    data = saveFreshman(data, 17);
    assertEquals(courses, data.at("/state/schoolCourses"));
    ((ObjectNode) data.required("state")).withArray("schoolCourses").add(manualCourse());
    saveFreshman(data, null);
    data.set("state", before.required("state"));
    saveFreshman(data, 17);
  }

  @Test void invalidSchoolCoursesCannotBeSaved() throws Exception {
    var data = fetch("freshman");
    var state = (ObjectNode) data.required("state");
    var original = state.withArray("schoolCourses");
    for (var bad : List.of(mapper.nullNode(), mapper.getNodeFactory().textNode("x"))) {
      state.set("schoolCourses", bad);
      saveFreshman(data, null);
    }
    for (var bad : List.of(mapper.nullNode(), manualCourse().put("id", "school-Z"),
        manualCourse().put("id", original.get(0).path("id").asText()),
        manualCourse().put("name", "  "), manualCourse().put("name", "\u00a0"),
        manualCourse().put("name", "가".repeat(201)), manualCourse().put("code", "x".repeat(33)),
        manualCourse().put("name", "\uFEFF"), manualCourse().put("name", "🚀".repeat(101)),
        manualCourse().put("code", "🚀".repeat(17)), manualCourse().put("credits", 0.5),
        manualCourse().put("credits", -1), manualCourse().put("credits", 11),
        manualCourse().put("source", "https://example.org/"),
        manualCourse().put("source", "https://info.hansung.ac.kr/a/../b"),
        manualCourse().put("source", "https://info.hansung.ac.kr/가"),
        manualCourse().put("source", "https://info.hansung.ac.kr/%EA%B0%80"),
        manualCourse().put("source", "https://info.hansung.ac.kr/?q=1"),
        manualCourse().put("manual", "true"), manualCourse().put("extra", true))) {
      state.set("schoolCourses", original.deepCopy().add(bad));
      saveFreshman(data, null);
    }
  }

  private Map<String, String> accountHashes(javax.sql.DataSource source) throws Exception {
    var hashes = new HashMap<String, String>();
    try (var c = source.getConnection(); var q = c.createStatement();
         var rows = q.executeQuery("SELECT student_id, password_hash FROM student_accounts")) {
      while (rows.next()) hashes.put(rows.getString(1), rows.getString(2));
    }
    return hashes;
  }

  @Test void existingCredentialsAreExtended(@TempDir Path dir, @Autowired DemoStudentStore store) throws Exception {
    var source = TestStudentDatabase.open(dir);
    var db = new StudentDatabase(mapper, source);
    db.transaction(c -> {
      for (String id : DemoStudentStore.LEGACY_IDS) db.insert(c, id, store.load(id).state(), 0);
      MySqlStudentTest.verifyStudents(db, c);
      return null;
    });
    var file = dir.resolve("student-logins.properties");
    var constructor = Class.forName("kr.ac.hansung.har.auth.StudentAccounts")
        .getDeclaredConstructor(javax.sql.DataSource.class, String.class);
    constructor.setAccessible(true);
    constructor.newInstance(source, file.toString());
    var hashes = accountHashes(source);
    assertEquals(DemoStudentStore.LEGACY_IDS, hashes.keySet());
    var original = new Properties();
    try (var in = Files.newInputStream(file)) { original.load(in); }
    var prefix = Files.readAllBytes(file);

    open(dir);
    db.transaction(c -> MySqlStudentTest.verifyStudents(db, c));
    Files.writeString(file, "junior=x\n", StandardOpenOption.APPEND);
    var failure = assertThrows(java.lang.reflect.InvocationTargetException.class,
        () -> constructor.newInstance(source, file.toString()));
    assertInstanceOf(java.io.IOException.class, failure.getCause());
    assertEquals(hashes.keySet(), accountHashes(source).keySet());
    Files.write(file, prefix);
    constructor.newInstance(source, file.toString());
    var current = accountHashes(source);
    assertEquals(Set.copyOf(DemoStudentStore.IDS), current.keySet());
    assertTrue(current.entrySet().containsAll(hashes.entrySet()));
    assertArrayEquals(prefix, Arrays.copyOf(Files.readAllBytes(file), prefix.length));
    try (var lines = Files.lines(file)) {
      assertEquals(6, lines.filter(line -> !line.isBlank() && !line.startsWith("#")).count());
    }
    var updated = new Properties();
    try (var in = Files.newInputStream(file)) { updated.load(in); }
    assertEquals(Set.copyOf(DemoStudentStore.IDS), updated.stringPropertyNames());
    assertTrue(updated.entrySet().containsAll(original.entrySet()));
    for (String id : DemoStudentStore.IDS) assertTrue(updated.getProperty(id).length() >= 16);
  }

  @Test void apiRoundTripAndConflicts() throws Exception {
    var session = login("business");
    var data = fetch("business");
    var other = fetch("design");
    var url = "/api/v1/students/business/records";
    var request = mapper.createObjectNode().put("revision", data.required("revision").asLong());
    request.set("state", data.required("state"));
    ((ObjectNode) request.at("/state/records/0")).put("grade","F");
    ((ObjectNode) request.at("/state/pointEntries/0")).put("points",88);
    mvc.perform(post(url).session(session).contentType(MediaType.APPLICATION_JSON).content(request.toString()))
        .andExpect(status().isOk()).andExpect(jsonPath("$.data.points.total").value(88))
        .andExpect(jsonPath("$.data.academicAudit.degreeGap").exists())
        .andExpect(jsonPath("$.data.policy.limit.maximum").exists());
    var after = fetch("business");
    assertEquals(request.required("state"), after.required("state"));
    assertEquals(88, after.at("/points/total").asInt());
    mvc.perform(post(url).session(session).contentType(MediaType.APPLICATION_JSON).content(request.toString()))
        .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("STALE_RECORD"));
    request.set("revision", after.required("revision"));
    ((ObjectNode) request.at("/state/records/0")).put("grade","X");
    mvc.perform(post(url).session(session).contentType(MediaType.APPLICATION_JSON).content(request.toString()))
        .andExpect(status().isUnprocessableEntity());
    request.set("state", other.required("state"));
    mvc.perform(post(url).session(session).contentType(MediaType.APPLICATION_JSON).content(request.toString()))
        .andExpect(status().isUnprocessableEntity());
    mvc.perform(get("/api/v1/students/unknown/records").session(session)).andExpect(status().isForbidden());
    mvc.perform(post(url).session(session).contentType(MediaType.APPLICATION_JSON).content("{")).andExpect(status().isBadRequest());
    assertEquals(after.required("state"), fetch("business").required("state"));
    assertEquals(other.required("state"), fetch("design").required("state"));
    mvc.perform(get("/student-demo?student=business").session(session)).andExpect(status().isOk())
        .andExpect(content().string(org.hamcrest.Matchers.containsString("88pt")));
  }

  @Test void databaseFailureRollsBackBothTables(@TempDir Path dir) throws Exception {
    var store = open(dir);
    var view = store.load("design");
    var db = new StudentDatabase(mapper, TestStudentDatabase.open(dir));
    assertThrows(ApiException.class, () -> db.transaction(c -> {
      db.replace(c, "design", view.state(), view.revision());
      throw new java.sql.SQLException("rollback");
    }));
    var restored = open(dir).load("design");
    assertEquals(view.revision(), restored.revision());
    assertEquals(view.state(), restored.state());
  }

  @Test
  void isolatedDemoPortDoesNotOpenOtherEndpointsOrOrigins() throws Exception {
    for (String path : List.of("/api/v1/advice", "/student-demo/it")) {
      String origin = path.startsWith("/api") ? "http://localhost:8094" : "http://localhost:8095";
      mvc.perform(post(path).header("Host", "localhost:8094").header("Origin", origin)
          .with(r -> { r.setServerPort(8094); return r; }))
          .andExpect(status().isForbidden());
    }
  }

  @Test
  void postRedirectGetAndBadInputsPreserveLastValidRecord() throws Exception {
    var session = login("it");
    String form = form(open(webDir), "it", Map.of("hsu-CTE0001", "F", "points", "175"))
        .entrySet().stream().map(e -> e.getKey() + "=" + e.getValue().replace("+", "%2B"))
        .collect(java.util.stream.Collectors.joining("&"));
    mvc.perform(post("/student-demo/it").session(session).header("Origin", "http://localhost:8080")
        .header("Host", "localhost:8080").contentType(MediaType.APPLICATION_FORM_URLENCODED).content(form)
        .with(request -> {
          // The live filter buffers the stream before Tomcat can populate this map.
          request.removeAllParameters();
          return request;
        }))
        .andExpect(status().isSeeOther()).andExpect(redirectedUrl("/student-demo?student=it"));
    for (String bad : List.of(form + "&points=3", form.replace("175", "201"),
        form.replace("=F", "=Z"), form.replace("CTE0001", "CTS0009"))) {
      mvc.perform(post("/student-demo/it").session(session).header("Origin", "http://localhost:8080")
          .header("Host", "localhost:8080").contentType(MediaType.APPLICATION_FORM_URLENCODED).content(bad))
          .andExpect(status().isUnprocessableEntity());
    }
    mvc.perform(post("/student-demo/it").session(session).contentType(MediaType.APPLICATION_FORM_URLENCODED).content(form))
        .andExpect(status().isForbidden());
    mvc.perform(get("/student-demo?student=it").session(session)).andExpect(status().isOk())
        .andExpect(content().string(org.hamcrest.Matchers.containsString("175pt")))
        .andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("경영학의 이해"))));
    totals(open(webDir).load("it"), 30, 175, 30);
  }

  private void extend(ObjectNode state) {
    state.putArray("interests").add("데이터 분석").add("서비스 기획");
    state.put("job","frontend").put("track","web").put("secondaryTrack","mobile").put("trackScenario","compare");
    state.putArray("checked").add("hsu-CTE0001");
    var activities = state.putArray("activities");
    var activity = activities.addObject().put("id","z").put("name","경진대회").put("hours",40)
        .put("date","2026-12-01").put("track","all");
    activity.putArray("skills").add(1).add(2).add(3).add(4).add(5);
    activities.add(activity.deepCopy().put("id","a").put("name","발표"));
    activity.put("type","교외").put("semester",4).put("organization","한성대학교");
    var plans = state.putArray("savedPlans");
    var plan = plans.addObject().put("id","first").put("label","초안").put("job","frontend")
        .put("primary","web").put("secondary","mobile").put("track","web").put("creditLimit",18)
        .put("created","2026-12-01T00:00:00Z").put("readiness",40).put("forecast",60).put("totalCredits",3);
    plan.putArray("terms").addObject().put("semester",5).put("credits",3).putArray("courses").add("hsu-CTE0001");
    plans.add(plan.deepCopy().put("id","p").put("label","대표").put("title","대체 제목"));
    state.putObject("planning").put("activePlanId","p").put("goal","웹 개발").putArray("tasks");
  }

  @Test void roleSelectionIsPrivateOptionalAndCatalogValidated() throws Exception {
    String url = "/api/v1/students/it/records";
    var before = fetch("it");
    var request = mapper.createObjectNode();
    request.set("revision", before.required("revision"));
    ObjectNode state = before.required("state").deepCopy();
    request.set("state", state);
    state.put("job", "ai").put("roleId", "ais");
    var session = login("it");
    mvc.perform(post(url).session(session).contentType(MediaType.APPLICATION_JSON).content(request.toString()))
        .andExpect(status().isOk());
    assertFalse(fetch("business").required("state").has("roleId"));
    var saved = fetch("it");
    assertEquals(state, saved.required("state"));
    assertEquals(state, open(webDir).load("it").state());
    var advice = mapper.createObjectNode();
    advice.set("state", saved.required("state"));
    mvc.perform(post("/api/v1/advice").contentType(MediaType.APPLICATION_JSON).content(advice.toString()))
        .andExpect(status().isOk());

    request.set("revision", saved.required("revision"));
    extend(state);
    state.put("job", "ai");
    ObjectNode plan = (ObjectNode) state.at("/savedPlans/0");
    plan.put("roleId", "ml").put("primary","web").put("secondary","web");
    mvc.perform(post(url).session(session).contentType(MediaType.APPLICATION_JSON).content(request.toString()))
        .andExpect(status().is(422)).andExpect(jsonPath("$.code").value("INVALID_STATE"));
    plan.put("primary","ai").put("secondary","ai");
    mvc.perform(post(url).session(session).contentType(MediaType.APPLICATION_JSON).content(request.toString()))
        .andExpect(status().isOk());
    saved = fetch("it");
    assertEquals(state, saved.required("state"));
    assertEquals(state, open(webDir).load("it").state());
    request.set("revision", saved.required("revision"));
    state.remove("roleId");
    mvc.perform(post(url).session(session).contentType(MediaType.APPLICATION_JSON).content(request.toString()))
        .andExpect(status().isOk());
    saved = fetch("it");
    assertEquals(state, saved.required("state"));
    assertEquals(before.at("/state/records"), saved.at("/state/records"));
    request.set("revision", saved.required("revision"));
    for (var bad : mapper.createArrayNode().addNull().add("").add("   ").add("unknown-role").add(123)) {
      state.set("roleId", bad);
      mvc.perform(post(url).session(session).contentType(MediaType.APPLICATION_JSON).content(request.toString()))
          .andExpect(status().is(422)).andExpect(jsonPath("$.code").value("INVALID_STATE"));
    }
    state.remove("roleId");
    plan.put("roleId", "unknown");
    mvc.perform(post(url).session(session).contentType(MediaType.APPLICATION_JSON).content(request.toString()))
        .andExpect(status().is(422)).andExpect(jsonPath("$.code").value("INVALID_STATE"));
    request.set("state", before.required("state"));
    mvc.perform(post(url).session(session).contentType(MediaType.APPLICATION_JSON).content(request.toString()))
        .andExpect(status().isOk());
  }

  @Test void duplicateLedgerKeysAreRejected() throws Exception {
    var session = login("it");
    var request = mapper.createObjectNode();
    var before = fetch("it");
    request.set("revision", before.get("revision"));
    var state = (ObjectNode) before.get("state");
    request.set("state", state);
    var entries = state.putArray("pointEntries");
    for (String id : List.of("a", "b"))
      entries.addObject().put("id", id).put("name", id).put("points", 10)
          .put("term", "20262").put("approved", true).put("ledgerKey", "123");
    mvc.perform(post("/api/v1/students/it/records").session(session)
        .contentType(MediaType.APPLICATION_JSON).content(request.toString()))
        .andExpect(status().is(422)).andExpect(jsonPath("$.code").value("INVALID_STATE"));
  }

  @Test void legacyDuplicateLedgerKeysRemainReadable(@TempDir Path dir) throws Exception {
    var store = open(dir);
    var view = store.load("it");
    var entries = ((ObjectNode) view.state()).putArray("pointEntries");
    for (String id : List.of("a", "b"))
      entries.addObject().put("id", id).put("name", id).put("points", 10)
          .put("term", "20262").put("approved", true).put("ledgerKey", "123");
    var db = new StudentDatabase(mapper, TestStudentDatabase.open(dir));
    db.transaction(c -> {
      db.replace(c, "it", view.state(), view.revision());
      return null;
    });
    assertEquals(entries, store.load("it").state().get("pointEntries"));
  }

  @Test void approvedFractionsAreSummedBeforeBaseline() throws Exception {
    var state = (ObjectNode) fetch("freshman").get("state");
    var entries = state.put("semester", 7).put("pointBaseline", 600).putArray("pointEntries");
    for (double points : new double[] {0.3, 0.8, 0.9})
      entries.addObject().put("id", "p" + points).put("name", "activity").put("points", points)
          .put("term", "20251").put("approved", true);
    var request = mapper.createObjectNode();
    request.set("state", state);
    mvc.perform(post("/api/v1/advice").contentType(MediaType.APPLICATION_JSON).content(request.toString()))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.points.total").value(602))
        .andExpect(jsonPath("$.data.pointPlan.terms[0].target").value(99));
  }

  @Test void fractionalBalanceDoesNotOverallocate() throws Exception {
    var state = (ObjectNode) fetch("freshman").get("state");
    state.put("pointBaseline", 799.5).putArray("pointEntries");
    var request = mapper.createObjectNode();
    request.set("state", state);
    mvc.perform(post("/api/v1/advice").contentType(MediaType.APPLICATION_JSON).content(request.toString()))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.points.remaining").value(0.5))
        .andExpect(jsonPath("$.data.pointPlan.terms[0].target").value(0.5))
        .andExpect(jsonPath("$.data.pointPlan.unplanned").value(0));
  }

  @Test void extendedStateSurvivesLoginReopenDeletionAndAdvice(@Autowired javax.sql.DataSource source) throws Exception {
    var session = login("it");
    var url = "/api/v1/students/it/records";
    var before = fetch("it");
    var request = mapper.createObjectNode();
    request.set("revision", before.get("revision"));
    var state = (ObjectNode) before.get("state").deepCopy();
    request.set("state", state);
    extend(state);
    var activities = state.withArray("activities");
    var plans = state.withArray("savedPlans");
    for (String key : List.of("version","demo","name","semester","entryYear","entryType","expectedGraduation",
        "homeUnit","enrollment","creditLimit","generalCredits","generalBreakdown","pointBaseline",
        "graduationChecks")) {
      var bad = request.deepCopy();
      ((ObjectNode)bad.get("state")).put(key,"변조");
      mvc.perform(post(url).session(session).contentType(MediaType.APPLICATION_JSON).content(bad.toString()))
          .andExpect(status().is(422)).andExpect(jsonPath("$.code").value("INVALID_STATE"));
    }
    for (var rows : List.of(activities,plans)) {
      rows.add(rows.get(0).deepCopy());
      mvc.perform(post(url).session(session).contentType(MediaType.APPLICATION_JSON).content(request.toString()))
          .andExpect(status().is(422)).andExpect(jsonPath("$.code").value("INVALID_STATE"));
      rows.remove(rows.size()-1);
    }
    for (String bad : List.of(" ", "x".repeat(129))) {
      ((ObjectNode)activities.get(0)).put("id",bad);
      mvc.perform(post(url).session(session).contentType(MediaType.APPLICATION_JSON).content(request.toString()))
          .andExpect(status().is(422)).andExpect(jsonPath("$.code").value("INVALID_STATE"));
    }
    ((ObjectNode)activities.get(0)).put("id","z").put("semester",9);
    mvc.perform(post(url).session(session).contentType(MediaType.APPLICATION_JSON).content(request.toString()))
        .andExpect(status().is(422)).andExpect(jsonPath("$.code").value("INVALID_STATE"));
    ((ObjectNode)activities.get(0)).put("semester",4);
    for (String pointer : List.of("/planning/activePlanId", "/planning", "/savedPlans/0/primary", "/activities/0/skills")) {
      var bad = request.deepCopy();
      var parent = (ObjectNode)bad.at("/state" + pointer.substring(0, pointer.lastIndexOf('/')));
      String field = pointer.substring(pointer.lastIndexOf('/') + 1);
      if (field.equals("activePlanId")) parent.put(field, "missing");
      else parent.put(field, true);
      mvc.perform(post(url).session(session).contentType(MediaType.APPLICATION_JSON).content(bad.toString()))
          .andExpect(status().is(422)).andExpect(jsonPath("$.code").value("INVALID_STATE"));
    }
    for (var expected : List.of(state, before.get("state"), state, before.get("state"))) {
      request.set("state",expected);
      mvc.perform(post(url).session(session).contentType(MediaType.APPLICATION_JSON).content(request.toString()))
          .andExpect(status().isOk());
      var saved = fetch("it");
      assertEquals(expected, saved.get("state"));
      var reopened = open(webDir).load("it");
      assertEquals(saved.get("revision").longValue(), reopened.revision());
      assertEquals(expected, reopened.state());
      var advice = mapper.createObjectNode();
      advice.set("state", saved.required("state"));
      mvc.perform(post("/api/v1/advice").contentType(MediaType.APPLICATION_JSON).content(advice.toString()))
          .andExpect(status().isOk());
      if (expected == state) {
        try (var c = source.getConnection(); var q = c.createStatement()) {
          try (var rows = q.executeQuery("SELECT plan_id,title,is_primary FROM saved_roadmaps WHERE student_id='it' ORDER BY position_no")) {
            assertTrue(rows.next());
            assertFalse(rows.getBoolean("is_primary"));
            assertTrue(rows.next());
            assertEquals("p",rows.getString("plan_id"));
            assertEquals("대표",rows.getString("title"));
            assertTrue(rows.getBoolean("is_primary"));
          }
          try (var rows = q.executeQuery("SELECT title,activity_type,semester FROM activities WHERE student_id='it' AND activity_id='a'")) {
            assertTrue(rows.next());
            assertEquals("발표",rows.getString(1));
            assertEquals("활동",rows.getString(2));
            assertNull(rows.getObject(3));
          }
        }
      }
      request.set("revision",saved.get("revision"));
    }
  }

  @Test void formUsesSameOriginReferrerAndRejectsNullOrigin() throws Exception {
    mvc.perform(get("/login")).andExpect(header().string("Referrer-Policy","same-origin"))
        .andExpect(content().string(org.hamcrest.Matchers.containsString("<form id=\"login\" method=\"post\">")));
    mvc.perform(post("/student-demo/it").session(login("it")).header("Origin","null")
        .contentType(MediaType.APPLICATION_FORM_URLENCODED)).andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("ORIGIN_DENIED"));
  }

  @Test void upgradeFourTablesAndRollbackExtendedRows(@TempDir Path dir) throws Exception {
    var initial = open(dir);
    initial.save("it", form(initial,"it",Map.of("school-ea68","C","points","134")));
    var old = initial.load("it");
    var source = TestStudentDatabase.open(dir);
    // Reconstruct the legacy schema in this disposable fixture, including arrays in profile.
    try (var c = source.getConnection(); var q = c.createStatement()) {
      for (String table : List.of("activities","saved_roadmaps","public_roadmaps"))
        q.execute("DROP TABLE " + table);
      q.executeUpdate("UPDATE students SET profile=CONCAT(LEFT(profile,CHAR_LENGTH(profile)-1),"
          + "',\"activities\":[],\"savedPlans\":[]}')");
    }
    var upgraded = open(dir);
    assertEquals(old.state(),upgraded.load("it").state());
    assertEquals(old.revision(),upgraded.load("it").revision());
    ObjectNode changed = old.state().deepCopy();
    extend(changed);
    ((ObjectNode)changed.at("/pointEntries/0")).put("points",99);
    try (var c = source.getConnection(); var q = c.createStatement()) {
      q.execute("ALTER TABLE saved_roadmaps ADD CONSTRAINT reject_second CHECK (position_no=0)");
    }
    assertEquals(503,assertThrows(ApiException.class,
        () -> upgraded.replace("it",changed,old.revision())).status);
    var restored = open(dir).load("it");
    assertEquals(old.state(),restored.state());
    assertEquals(old.revision(),restored.revision());
    try (var c = source.getConnection(); var q = c.createStatement()) {
      for (String table : List.of("activities","saved_roadmaps")) {
        try (var rows = q.executeQuery("SELECT COUNT(*) FROM " + table)) {
          assertTrue(rows.next());
          assertEquals(0,rows.getInt(1));
        }
      }
      q.execute("ALTER TABLE saved_roadmaps DROP CONSTRAINT reject_second");
    }
    upgraded.replace("it",changed,old.revision());
    assertEquals(changed,open(dir).load("it").state());
  }

  @Test void migrateLegacyPublicRoadmapsAndClaimOnce(@TempDir Path dir, @Autowired CatalogService catalog) throws Exception {
    open(dir);
    var source = TestStudentDatabase.open(dir);
    String file = dir.resolve("public-roadmaps.json").toString();
    var legacy = new PublicRoadmapService(mapper,catalog,file);
    String id = UUID.randomUUID().toString(), second = UUID.randomUUID().toString();
    var input = mapper.createObjectNode().put("id",id).put("title","공개").put("summary","요약")
        .put("job","frontend").put("primary","web").put("secondary","mobile").put("creditLimit",18)
        .put("manageToken","a".repeat(64));
    input.putArray("terms").addObject().put("semester",1).putArray("courses");
    input.putArray("activities");
    legacy.publish(input);
    legacy.publish(input.deepCopy().put("id",second));
    var token = mapper.createObjectNode().put("manageToken","a".repeat(64));
    legacy.withdraw(second,token);
    String original = Files.readString(Path.of(file));
    var broken = mapper.readTree(original);
    ((ObjectNode)broken.get(1)).remove("tokenHash");
    Files.writeString(Path.of(file),broken.toString());
    assertThrows(ApiException.class, () -> new PublicRoadmapService(mapper,catalog,file,source));
    try (var c = source.getConnection(); var q = c.createStatement();
         var rows = q.executeQuery("SELECT COUNT(*) FROM public_roadmaps")) {
      assertTrue(rows.next());
      assertEquals(0,rows.getInt(1));
    }
    Files.writeString(Path.of(file),original);
    var service = new PublicRoadmapService(mapper,catalog,file,source);
    assertEquals(legacy.list(),service.list());
    try (var c = source.getConnection(); var q = c.createStatement();
         var rows = q.executeQuery("SELECT owner_student_id,token_hash FROM public_roadmaps")) {
      assertTrue(rows.next());
      assertNull(rows.getString(1));
      assertEquals(mapper.readTree(original).at("/0/tokenHash").asText(),rows.getString(2));
    }
    var empty = mapper.createObjectNode();
    var noToken = input.deepCopy();
    noToken.remove("manageToken");
    assertEquals(403,assertThrows(ApiException.class,()->service.withdraw(id,empty,"it")).status);
    assertEquals(409,assertThrows(ApiException.class,()->service.publish(noToken,"it")).status);
    assertEquals(409,assertThrows(ApiException.class,()->service.publish(input.deepCopy().put("manageToken","b".repeat(64)),"it")).status);
    service.withdraw(id,token,"it");
    service.publish(input.deepCopy().put("id",second),"business");
    var reopened = new PublicRoadmapService(mapper,catalog,file,source);
    assertEquals(second,reopened.list().at("/items/0/id").asText());
    assertEquals(409,assertThrows(ApiException.class,()->reopened.publish(input,"business")).status);
    assertEquals(403,assertThrows(ApiException.class,()->reopened.withdraw(second,token,"it")).status);
    reopened.publish(noToken,"it");
    reopened.withdraw(second,empty,"business");
    assertEquals(legacy.list(),reopened.list());
    assertEquals(original,Files.readString(Path.of(file)));
  }

  @Test void accountOwnsPublicRoadmap(@Autowired javax.sql.DataSource source) throws Exception {
    String url = "/api/v1/public-roadmaps", id = UUID.randomUUID().toString(), withdraw = url+"/"+id+"/withdraw";
    var owner = login("it");
    var other = login("business");
    var body = mapper.createObjectNode().put("id",id).put("title","공개").put("summary","요약")
        .put("job","frontend").put("primary","web").put("secondary","mobile").put("creditLimit",18);
    body.putArray("terms").addObject().put("semester",1).putArray("courses");
    body.putArray("activities");
    for (String path : List.of(url,withdraw))
      mvc.perform(post(path).contentType(MediaType.APPLICATION_JSON).content("{}"))
          .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("LOGIN_REQUIRED"));
    mvc.perform(post(url).session(owner).header("Origin","http://localhost:8094")
        .with(r -> { r.setServerPort(8094); return r; }).contentType(MediaType.APPLICATION_JSON).content(body.toString()))
        .andExpect(status().isOk());
    try (var c = source.getConnection(); var q = c.prepareStatement("SELECT owner_student_id,token_hash FROM public_roadmaps WHERE roadmap_id=?")) {
      q.setString(1,id);
      try (var row = q.executeQuery()) {
        assertTrue(row.next());
        assertEquals("it",row.getString(1));
        assertEquals(64,row.getString(2).length());
      }
    }
    mvc.perform(post(withdraw).session(other).contentType(MediaType.APPLICATION_JSON).content("{}"))
        .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("PUBLIC_OWNER_DENIED"));
    mvc.perform(post(withdraw).session(owner).contentType(MediaType.APPLICATION_JSON)
        .content(mapper.createObjectNode().put("manageToken","wrong").toString())).andExpect(status().isForbidden());
    mvc.perform(post(withdraw).session(owner).contentType(MediaType.APPLICATION_JSON).content("{}"))
        .andExpect(status().isOk());
    mvc.perform(post(url).session(other).contentType(MediaType.APPLICATION_JSON).content(body.toString()))
        .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("PUBLIC_ID_CONFLICT"));
    mvc.perform(get(url)).andExpect(jsonPath("$.data.items").isEmpty());
    mvc.perform(post(url).session(owner).contentType(MediaType.APPLICATION_JSON).content(body.toString()))
        .andExpect(status().isOk());
    var result = mvc.perform(get(url)).andExpect(status().isOk()).andExpect(jsonPath("$.data.items[0].id").value(id))
        .andReturn().getResponse().getContentAsString();
    for (String field : List.of("owner","token_hash","tokenHash","manageToken","studentId","grade","records"))
      assertFalse(result.contains(field));
  }
}
