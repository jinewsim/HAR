package kr.ac.hansung.har.advisor;

import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.*;
import java.time.*;
import java.util.*;
import kr.ac.hansung.har.api.ApiException;

/** Request-scoped Java implementation. It never executes another runtime. */
public final class AdvisorContext {
  private static final ObjectMapper M = new ObjectMapper();
  public static final Set<String> MAJOR = Set.of("전기", "전필", "전선");
  public final JsonNode data, state;
  public final Map<String, JsonNode> courses;
  public final LocalDate today;

  AdvisorContext(JsonNode data, JsonNode state, LocalDate today) {
    this.data = data;
    this.state = state;
    this.today = today;
    Map<String, JsonNode> courses = new LinkedHashMap<>();
    for (JsonNode c : data.path("courses")) courses.put(t(c, "id"), c);
    for (JsonNode c : data.path("legacyCourses")) courses.put(t(c, "id"), c);
    if (state.path("schoolCourses").isArray()) {
      for (JsonNode c : state.path("schoolCourses")) {
        if (!c.isObject()) continue;
        ObjectNode copy = c.deepCopy();
        copy.put("official", false);
        copy.put("legacy", false);
        copy.put("track", "all");
        copy.set("skills", M.valueToTree(List.of(0, 0, 0, 0, 0)));
        courses.put(t(c, "id"), copy);
      }
    }
    this.courses = Collections.unmodifiableMap(courses);
    validate();
  }

  public static String t(JsonNode n, String key) {
    return n.path(key).asText("");
  }

  public static double n(JsonNode node, String key) {
    return node.path(key).asDouble();
  }

  public static List<JsonNode> list(JsonNode node) {
    List<JsonNode> r = new ArrayList<>();
    node.forEach(r::add);
    return r;
  }

  public static boolean has(JsonNode array, String value) {
    for (JsonNode n : array) if (n.asText().equals(value)) return true;
    return false;
  }

  public static double grade(String g) {
    return switch (g) {
      case "A+" -> 4.5;
      case "A" -> 4;
      case "B+" -> 3.5;
      case "B" -> 3;
      case "C+" -> 2.5;
      case "C" -> 2;
      case "D+" -> 1.5;
      case "D" -> 1;
      default -> 0;
    };
  }

  public static boolean passed(JsonNode r) {
    return t(r, "grade").equals("P") || grade(t(r, "grade")) > 0;
  }

  public static void require(boolean condition) {
    if (!condition) throw new ApiException(422, "INVALID_STATE", "학업 기록의 필수 값·성적·학기를 확인해 주세요.");
  }

  public static boolean bounded(JsonNode x, double min, double max) {
    return x.isNumber()
        && Double.isFinite(x.asDouble())
        && x.asDouble() >= min
        && x.asDouble() <= max;
  }

  public static boolean text(JsonNode x, int max) {
    return x.isTextual() && x.asText().length() <= max;
  }

  private void validate() {
    require(
        state.isObject()
            && state.path("version").isIntegralNumber()
            && Set.of(2, 3).contains(state.path("version").asInt())
            && text(state.path("name"), 30));
    require(
        data.path("jobs").has(t(state, "job"))
            && state.path("semester").isIntegralNumber()
            && bounded(state.path("semester"), 1, 8));
    require(
        validTrack(t(state, "track"))
            && state.path("creditLimit").isIntegralNumber()
            && Set.of(6, 9, 12, 15, 18).contains(state.path("creditLimit").asInt())
            && bounded(state.path("generalCredits"), 0, 200));
    for (String key : List.of("records", "activities", "savedPlans", "checked"))
      require(state.path(key).isArray());
    require(
        state.path("records").size() <= courses.size()
            && state.path("activities").size() <= 500
            && state.path("savedPlans").size() <= 10);
    if (state.has("schoolCourses")) {
      require(state.path("schoolCourses").isArray() && state.path("schoolCourses").size() <= 500);
      Set<String> ids = new HashSet<>();
      for (JsonNode c : state.path("schoolCourses")) {
        require(
            t(c, "id").matches("school-[a-f0-9]{1,8}")
                && ids.add(t(c, "id"))
                && text(c.path("name"), 200)
                && !t(c, "name").isBlank()
                && text(c.path("code"), 32)
                && bounded(c.path("credits"), 0, 10)
                && schoolSource(t(c, "source")).equals(t(c, "source")));
      }
    }
    Set<String> seen = new HashSet<>();
    for (JsonNode r : state.path("records")) {
      require(
          courses.containsKey(t(r, "course"))
              && seen.add(t(r, "course"))
              && Set.of("A+", "A", "B+", "B", "C+", "C", "D+", "D", "F", "P", "NP")
                  .contains(t(r, "grade"))
              && r.path("semester").isIntegralNumber()
              && bounded(r.path("semester"), 1, state.path("semester").asInt())
              && bounded(r.path("hours"), 0, 1000)
              && r.path("id").isTextual());
      JsonNode c = courses.get(t(r, "course"));
      if (r.has("unit"))
        require(
            data.path("tracks").has(t(r, "unit"))
                && (!c.path("official").asBoolean() || has(c.path("units"), t(r, "unit"))));
      if (r.has("category"))
        require(Set.of("전기", "전필", "전선", "일선", "교필", "선필교", "자율").contains(t(r, "category")));
    }
    for (JsonNode a : state.path("activities")) {
      require(
          a.path("id").isTextual()
              && text(a.path("name"), 200)
              && bounded(a.path("hours"), 0, 1000)
              && a.path("skills").isArray()
              && a.path("skills").size() == 5
              && t(a, "date").matches("\\d{4}-\\d{2}-\\d{2}")
              && (t(a, "track").equals("all") || data.path("fields").has(t(a, "track"))));
      for (JsonNode skill : a.path("skills")) require(bounded(skill, 0, 40));
    }
    validateRoleFormat(state);
    if (state.has("secondaryTrack")) require(validTrack(t(state, "secondaryTrack")));
    if(state.has("trackScenario")) require(Set.of("enrolled","compare").contains(t(state,"trackScenario")));
    if(state.has("enrollment")) {
      JsonNode e=state.path("enrollment");
      require(e.isObject() && data.path("tracks").has(t(e,"primary")) && data.path("tracks").has(t(e,"secondary")) && (!t(e,"primary").equals(t(e,"secondary")) || allowsSingleMajor(t(e,"primary"))) && t(e,"source").equals("manual"));
      try { Instant.parse(t(e,"confirmedAt")); } catch(Exception ex) { require(false); }
    }

    if (state.has("entryYear"))
      require(
          state.path("entryYear").isIntegralNumber()
              && bounded(state.path("entryYear"), 2000, 2030));
    if (state.has("entryType"))
      require(Set.of("freshman", "transfer").contains(t(state, "entryType")));
    if (state.has("expectedGraduation"))
      require(t(state, "expectedGraduation").matches("20\\d{2}-(02|08)"));
    if (state.has("homeUnit")) require(text(state.path("homeUnit"), 80));
    if (state.has("pointBaseline")) require(bounded(state.path("pointBaseline"), 0, 10000));
    if (state.has("pointEntries")) {
      require(state.path("pointEntries").isArray() && state.path("pointEntries").size() <= 1000);
      for (JsonNode p : state.path("pointEntries"))
        require(
            p.path("id").isTextual()
                && text(p.path("name"), 200)
                && !t(p, "name").isBlank()
                && bounded(p.path("points"), 0, 200)
                && t(p, "term").matches("20\\d{2}[12]")
                && p.path("approved").isBoolean());
    }
    if (state.has("schoolPointCarry")) {
      JsonNode p = state.path("schoolPointCarry");
      require(
          t(p, "term").matches("20\\d{2}[12]")
              && bounded(p.path("points"), 0, 200)
              && t(p, "source").startsWith("https://hsportal.hansung.ac.kr/"));
    }
    if (state.has("generalBreakdown")) {
      JsonNode g = state.path("generalBreakdown");
      for (String k : List.of("required", "elective", "free")) require(bounded(g.path(k), 0, 200));
      require(g.path("areas").isIntegralNumber() && bounded(g.path("areas"), 0, 5));
    }
    for (JsonNode id : state.path("checked"))
      require(id.isTextual() && courses.containsKey(id.asText()));
    if (state.has("graduationChecks")) {
      require(state.path("graduationChecks").isArray());
      for (JsonNode c : state.path("graduationChecks")) require(text(c, 200));
    }
    for (JsonNode p : state.path("savedPlans")) {
      validateRoleFormat(p);
      require(
          p.path("id").isTextual()
              && data.path("jobs").has(t(p, "job"))
              && data.path("tracks").has(t(p, "primary"))
              && data.path("tracks").has(t(p, "secondary"))
              && (!t(p, "primary").equals(t(p, "secondary")) || allowsSingleMajor(t(p, "primary")))
              && validTrack(t(p, "track"))
              && Set.of(6, 9, 12, 15, 18).contains(p.path("creditLimit").asInt())
              && text(p.path("label"), 100)
              && bounded(p.path("readiness"), 0, 100)
              && bounded(p.path("forecast"), 0, 100)
              && bounded(p.path("totalCredits"), 0, Double.MAX_VALUE)
              && p.path("terms").isArray()
              && p.path("terms").size() <= 8);
      try {
        Instant.parse(t(p, "created"));
      } catch (Exception e) {
        require(false);
      }
      for (JsonNode term : p.path("terms")) {
        require(
            term.path("semester").isIntegralNumber()
                && bounded(term.path("semester"), 1, 8)
                && bounded(term.path("credits"), 0, Double.MAX_VALUE)
                && term.path("courses").isArray()
                && term.path("courses").size() <= 32);
        for (JsonNode id : term.path("courses")) require(courses.containsKey(id.asText()));
      }
    }
  }

  public boolean allowsSingleMajor(String id) {
    JsonNode track = data.path("tracks").path(id);
    return track.isObject() && !track.path("legacy").asBoolean() && Set.of("학과", "전공").contains(t(track, "kind"));
  }

  private void validateRoleFormat(JsonNode node) {
    if (node.has("roleId"))
      require(node.path("roleId").isTextual() && t(node, "roleId").matches("[a-z0-9_-]{1,64}"));
  }

  boolean validTrack(String id) {
    return id.equals("auto") || data.path("tracks").has(id);
  }

  public static String schoolSource(String source) {
    try {
      if (source.length() > 1000) throw new IllegalArgumentException();
      java.net.URI u = java.net.URI.create(source);
      if (!"https".equals(u.getScheme())
          || !Set.of("info.hansung.ac.kr", "hsportal.hansung.ac.kr").contains(u.getHost())
          || u.getUserInfo() != null
          || u.getPort() != -1) throw new Exception();
      return "https://" + u.getHost() + (u.getPath().isEmpty() ? "/" : u.getPath());
    } catch (Exception e) {
      throw new ApiException(422, "INVALID_INPUT", "학교 내역 출처를 확인해 주세요.");
    }
  }

  public String unit(JsonNode r) {
    return r.hasNonNull("unit") && !t(r, "unit").isEmpty()
        ? t(r, "unit")
        : t(courses.get(t(r, "course")), "unit");
  }

  // 학과 홈페이지 원본의 "전공필수" 등은 줄임말로 맞춰 읽는다(restrictions.js majorCategory와 같음).
  private static final Map<String, String> CATEGORY_ALIASES =
      Map.of("전공필수", "전필", "전공기초", "전기", "전공선택", "전선", "전선(상호)", "전선");

  public static String majorCategory(JsonNode membership) {
    String category = t(membership, "category");
    return CATEGORY_ALIASES.getOrDefault(category, category);
  }

  public JsonNode membership(JsonNode c, String u) {
    JsonNode fallback = MissingNode.getInstance();
    for (JsonNode m : c.path("memberships"))
      if (t(m, "unit").equals(u)) {
        if (fallback.isMissingNode()) fallback = m;
        if (!t(m, "source").contains("info.hansung")) return m;
      }
    return fallback;
  }

  public boolean hasEnrollment() { return state.path("semester").asInt()>2 && state.path("enrollment").isObject(); }

  public static int termIndex(String term) {
    return Integer.parseInt(term.substring(0, 4)) * 2 + Integer.parseInt(term.substring(4));
  }
}
