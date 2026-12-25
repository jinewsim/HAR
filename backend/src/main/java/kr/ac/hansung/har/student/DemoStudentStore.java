package kr.ac.hansung.har.student;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.io.IOException;
import javax.sql.DataSource;
import java.nio.file.*;
import java.util.*;
import kr.ac.hansung.har.academic.AcademicCalculator;
import kr.ac.hansung.har.advisor.AdvisorContext;
import kr.ac.hansung.har.advisor.AdvisorService;
import kr.ac.hansung.har.analysis.AnalysisData;
import kr.ac.hansung.har.api.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

@Service
@Profile("student-demo")
final class DemoStudentStore {
  static final List<String> IDS = List.of("it", "business", "design", "freshman", "junior", "senior");
  static final Set<String> LEGACY_IDS = Set.of("it", "business", "design");
  record View(JsonNode state, JsonNode advice, AcademicCalculator.Result academic, long revision) {
    boolean saved() { return revision > 0; }
  }

  private final Set<String> roleIds = new HashSet<>();
  private final ObjectMapper mapper;
  private final AdvisorService advisor;
  private final StudentDatabase db;
  private final AcademicCalculator calculator;
  private final Map<String, String> labels = new LinkedHashMap<>();

  DemoStudentStore(ObjectMapper mapper, AdvisorService advisor, AcademicCalculator calculator, AnalysisData analysisData, DataSource source,
      @Value("${har.demo.directory:.local/academic-demo-v1}") String directory) throws IOException {
    for (JsonNode job : (JsonNode) analysisData.jobs("")) roleIds.add(job.required("id").asText());
    this.mapper = mapper;
    this.calculator = calculator;
    this.advisor = advisor;
    var root = Path.of(directory).toAbsolutePath().normalize();
    Files.createDirectories(root);
    db = new StudentDatabase(mapper, source);
    db.transaction(c -> {
      for (String id : IDS) {
        var existing = db.find(c, id);
        if (existing == null) {
          if (LEGACY_IDS.contains(id) && Files.exists(root.resolve("students.mv.db")))
            throw new IllegalStateException("Existing H2 data detected. Run migrateStudents first.");
          var file = root.resolve(id + ".json");
          boolean imported = !Files.notExists(file);
          JsonNode example;
          try (var input = new ClassPathResource("student-demo/" + id + ".json").getInputStream()) {
            example = mapper.readTree(input).required("state");
          }
          JsonNode state = example;
          if (imported) {
            try {
              state = mapper.readTree(Files.readAllBytes(file)).required("state");
              var expected = example.deepCopy();
              apply(expected, fields(state));
              if (!expected.equals(state)) throw invalid();
            } catch (IOException | RuntimeException e) {
              throw new ApiException(503, "DEMO_READ_FAILED", id + " 저장 파일을 확인해 주세요. 원본은 유지됩니다.");
            }
          }
          validate(state, 0);
          db.insert(c, id, state, imported ? 1 : 0);
          existing = db.find(c, id);
          if (!existing.state().equals(state)) throw new IOException("DB import mismatch: " + id);
        }
        int semester = existing.state().required("semester").asInt();
        labels.put(id, existing.state().required("name").asText() + " · " + ((semester + 1) / 2) + "학년");
      }
      return null;
    });
  }

  String label(String id) { return labels.get(id); }

  private void checkId(String id) {
    if (!IDS.contains(id)) throw new ApiException(404, "NOT_FOUND", "등록된 시연 학생을 선택해 주세요.");
  }

  private static ApiException invalid() {
    return new ApiException(422, "INVALID_STATE", "학생 정보, 수강 기록과 비교과 포인트를 확인해 주세요.");
  }

  private static ObjectNode immutableProfile(JsonNode state) {
    var profile = StudentDatabase.profile(state);
    profile.remove(List.of("job", "roleId", "track", "secondaryTrack", "trackScenario", "checked", "planning", "interests", "schoolCourses"));
    return profile;
  }

  private static void optionalText(JsonNode row, String key, int max) {
    if (row.has(key) && (!row.get(key).isTextual() || row.get(key).textValue().length() > max)) throw invalid();
  }

  private static final Set<String> TYPES = Set.of("비교과", "교외", "상담", "기타");

  private static void validatePlanning(JsonNode row, String tasksKey) {
    if (row.has("semesterGoals")) {
      var goals = row.get("semesterGoals");
      if (!goals.isObject()) throw invalid();
      for (var goal : goals.properties()) {
        if (!goal.getKey().matches("[1-8]")) throw invalid();
        optionalText(goals, goal.getKey(), 1000);
      }
    }
    if (!row.has(tasksKey)) return;
    var tasks = row.get(tasksKey);
    if (!tasks.isArray() || tasks.size() > 200) throw invalid();
    var ids = new HashSet<String>();
    for (var task : tasks) {
      optionalText(task, "id", 100);
      optionalText(task, "name", 200);
      optionalText(task, "note", 2000);
      var term = task.path("semester");
      if (task.path("id").asText("").isEmpty() || !ids.add(task.get("id").asText())
          || task.path("name").asText("").isBlank() || !TYPES.contains(task.path("type").asText(""))
          || !term.isIntegralNumber() || !term.canConvertToInt() || term.intValue() < 1 || term.intValue() > 8
          || !task.path("dueDate").isTextual()) throw invalid();
      String due = task.get("dueDate").textValue();
      if (!due.isEmpty()) {
        if (!due.matches("20[0-9]{2}-[0-9]{2}-[0-9]{2}")) throw invalid();
        try { java.time.LocalDate.parse(due); }
        catch (java.time.DateTimeException e) { throw invalid(); }
      }
    }
  }

  private static void validateActivity(JsonNode row, int semester) {
    var term = row.path("semester");
    if (row.path("name").asText("").isBlank()
        || (row.has("type") && !TYPES.contains(row.path("type").asText("")))
        || (row.has("semester") && (!term.isIntegralNumber() || !term.canConvertToInt()
            || term.intValue() < 1 || term.intValue() > semester))) throw invalid();
    optionalText(row, "organization", 120);
    optionalText(row, "description", 4000);
    optionalText(row, "planTaskId", 100);
    optionalText(row, "evidenceUrl", 1000);
    String evidence = row.path("evidenceUrl").asText("");
    if (!evidence.isEmpty()) {
      try {
        var uri = java.net.URI.create(evidence);
        if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null)
          throw invalid();
      } catch (IllegalArgumentException e) { throw invalid(); }
    }
  }

  private static void validateSchoolCourses(JsonNode courses) {
    if (!courses.isArray() || courses.size() > 500) throw invalid();
    var fields = Set.of("id", "code", "name", "credits", "source", "manual");
    var ids = new HashSet<String>();
    for (var c : courses) {
      if (!c.isObject()) throw invalid();
      for (var keys = c.fieldNames(); keys.hasNext(); ) {
        if (!fields.contains(keys.next())) throw invalid();
      }
      String id = c.path("id").textValue();
      String name = c.path("name").textValue();
      String code = c.path("code").textValue();
      var credits = c.path("credits");
      String source = c.path("source").textValue();
      if (id == null || !id.matches("school-[a-f0-9]{1,8}") || !ids.add(id)
          || name == null || name.length() > 200
          || name.replaceAll("[\\s\\p{Z}\\uFEFF]+", " ").trim().isEmpty()
          || code == null || code.length() > 32
          || !credits.isIntegralNumber() || !credits.canConvertToInt()
          || credits.intValue() < 0 || credits.intValue() > 10
          || source == null || (c.has("manual") && !c.get("manual").isBoolean())) throw invalid();
      String canonical;
      try {
        canonical = AdvisorContext.schoolSource(source);
      } catch (ApiException e) {
        throw invalid();
      }
      var uri = java.net.URI.create(source);
      if (!canonical.equals(source) || !uri.normalize().equals(uri)
          || !uri.toASCIIString().equals(source) || !uri.getRawPath().equals(uri.getPath())) throw invalid();
    }
  }

  private void validateRole(JsonNode node) {
    if (node.has("roleId") && (!node.path("roleId").isTextual() || !roleIds.contains(node.get("roleId").textValue())))
      throw invalid();
  }

  private View validate(JsonNode state, long revision) {
    validateRole(state);
    if (state.has("schoolCourses")) validateSchoolCourses(state.get("schoolCourses"));
    if (state.has("interests")) {
      var interests = state.get("interests");
      if (!interests.isArray() || interests.size() > 50) throw invalid();
      var seen = new HashSet<String>();
      for (var item : interests) {
        if (!item.isTextual()) throw invalid();
        String value = item.textValue();
        if (value.codePointCount(0, value.length()) > 100) throw invalid();
        String normalized = value.replaceAll("[\\s\\p{Z}]+", " ").trim();
        if (normalized.isEmpty() || !seen.add(normalized)) throw invalid();
      }
    }
    var planning = state.path("planning");
    if (state.has("planning") && !planning.isObject()) throw invalid();
    optionalText(planning, "activePlanId", 100);
    optionalText(planning, "goal", 2000);
    optionalText(planning, "reflection", 10000);
    validatePlanning(planning, "tasks");
    String active = planning.path("activePlanId").asText("");
    for (String key : List.of("records", "pointEntries", "activities", "savedPlans")) {
      if (!state.path(key).isArray()) throw invalid();
      var ids = new HashSet<String>();
      for (var row : state.path(key)) {
        String id = row.path("id").textValue();
        if (id == null || id.isBlank() || id.length() > 128 || !ids.add(id)) throw invalid();
        if (key.equals("activities")) validateActivity(row, state.path("semester").intValue());
        if (key.equals("savedPlans")) {
          validateRole(row);
          if (!row.path("primary").isTextual() || !row.path("secondary").isTextual()
              || !row.path("creditLimit").isIntegralNumber()
              || !row.path("creditLimit").canConvertToInt()) throw invalid();
          optionalText(row, "careerGoal", 2000);
          validatePlanning(row, "plannedActivities");
        }
        if (key.equals("pointEntries") && !row.path("points").isIntegralNumber()) throw invalid();
      }
      if (key.equals("savedPlans") && !active.isEmpty() && !ids.contains(active)) throw invalid();
    }
    var body = mapper.createObjectNode();
    body.set("state", state);
    // AdvisorContext validates saved plan pairs against the same catalog as enrollment.
    var advice = advisor.compute("advice", body);
    var academic = calculator.calculate(state, advice.required("graduation"), state.path("evidence"));
    return new View(state, advice, academic, revision);
  }

  synchronized View load(String id) {
    checkId(id);
    var snapshot = db.transaction(c -> db.find(c, id));
    return validate(snapshot.state(), snapshot.revision());
  }

  synchronized View replace(String id, JsonNode state, long revision) {
    checkId(id);
    return db.transaction(c -> {
      var current = db.find(c, id);
      if (!state.isObject() || !immutableProfile(current.state()).equals(immutableProfile(state)))
        throw invalid();
      var seenLedgerKeys = new HashSet<String>();
      for (var row : state.path("pointEntries")) {
        String ledgerKey = row.path("ledgerKey").asText("");
        if (!ledgerKey.isEmpty() && !seenLedgerKeys.add(ledgerKey)) throw invalid();
      }
      var view = validate(state, revision + 1);
      db.replace(c, id, state, revision);
      return view;
    });
  }

  synchronized void save(String id, Map<String, String> form) {
    var view = load(id);
    var values = new HashMap<>(form);
    String revision = values.remove("revision");
    if (revision == null || !revision.matches("[0-9]{1,18}")) throw invalid();
    apply(view.state(), values);
    replace(id, view.state(), Long.parseLong(revision));
  }

  static JsonNode workshop(JsonNode state) {
    for (var entry : state.path("pointEntries"))
      if (entry.path("approved").asBoolean() && "진로 워크숍".equals(entry.path("name").asText()))
        return entry;
    return null;
  }

  private static Map<String,String> fields(JsonNode state) {
    Map<String,String> values = new HashMap<>();
    for (var row : state.required("records"))
      values.put(row.required("course").asText(), row.required("grade").asText());
    var entry = workshop(state);
    if (entry != null) values.put("points", entry.required("points").asText());
    return values;
  }

  private static void apply(JsonNode state, Map<String,String> values) {
    if (!fields(state).keySet().equals(values.keySet())) throw invalid();
    for (var record : state.required("records"))
      ((ObjectNode) record).put("grade", values.get(record.required("course").asText()));
    var entry = workshop(state);
    if (entry != null) {
      String points = values.get("points");
      if (points == null || !points.matches("[0-9]{1,3}") || Integer.parseInt(points) > 200) throw invalid();
      ((ObjectNode) entry).put("points", Integer.parseInt(points));
    }
  }
}
