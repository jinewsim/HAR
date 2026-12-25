package kr.ac.hansung.har.academic;

import static kr.ac.hansung.har.advisor.AdvisorContext.*;
import kr.ac.hansung.har.advisor.AdvisorContext;
import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.*;
import java.time.*;
import java.util.*;

public final class AcademicProgress {
  private static final ObjectMapper M = new ObjectMapper();
  private final JsonNode data, state;
  private final Map<String, JsonNode> courses;
  private final AdvisorContext context;

  public AcademicProgress(AdvisorContext context) {
    this.context = context;
    this.data = context.data;
    this.state = context.state;
    this.courses = context.courses;
  }

  String currentTerm() {
    return ""
        + (context.today.getYear() - (context.today.getMonthValue() < 3 ? 1 : 0))
        + (context.today.getMonthValue() >= 3 && context.today.getMonthValue() <= 8 ? 1 : 2);
  }

  int cap(String term) {
    return state.path("semester").asInt() + termIndex(term) - termIndex(currentTerm()) == 8
        ? 400
        : 200;
  }

  public ObjectNode points() {
    String term = currentTerm(),
        previous =
            term.endsWith("1")
                ? (Integer.parseInt(term.substring(0, 4)) - 1) + "2"
                : term.substring(0, 4) + "1";
    int required =
        state.path("entryYear").asInt(2025) < 2016
            ? 0
            : t(state, "entryType").equals("transfer") ? 400 : 800;
    double approved = 0;
    double pending = 0;
    Map<String, Double> byTerm = new LinkedHashMap<>();
    for (JsonNode p : state.path("pointEntries")) {
      if (p.path("approved").asBoolean()) {
        approved += n(p, "points");
        byTerm.merge(t(p, "term"), n(p, "points"), Double::sum);
      } else pending += n(p, "points");
    }
    double total = n(state, "pointBaseline") + approved;
    double current = byTerm.getOrDefault(term, 0.0),
        carry =
            t(state.path("schoolPointCarry"), "term").equals(term)
                ? n(state.path("schoolPointCarry"), "points")
                : 0;
    List<Object> over = new ArrayList<>();
    byTerm.forEach(
        (t, p) -> {
          if (p > cap(t) + (t.equals(previous) ? carry : 0))
            over.add(Map.of("term", t, "points", p, "cap", cap(t)));
        });
    return M.valueToTree(
        Map.ofEntries(
            Map.entry("required", required),
            Map.entry("total", total),
            Map.entry("remaining", Math.max(0, required - total)),
            Map.entry("pending", pending),
            Map.entry("current", current),
            Map.entry("currentCap", cap(term)),
            Map.entry("currentTerm", term),
            Map.entry("carry", carry),
            Map.entry("currentAvailable", Math.max(0, cap(term) - current - carry)),
            Map.entry("overLimit", over),
            Map.entry("byTerm", byTerm),
            Map.entry("baseline", n(state, "pointBaseline"))));
  }

  public ObjectNode pointPlan(JsonNode plan) {
    JsonNode p = points();
    double remain = n(p, "remaining");
    ArrayNode terms = M.createArrayNode();
    for (int i = 0; i < plan.path("terms").size(); i++) {
      JsonNode t = plan.path("terms").path(i);
      double
          cap =
              t(t, "calendarTerm").equals(t(p, "currentTerm"))
                  ? n(p, "currentAvailable")
                  : t.path("semester").asInt() == 8 ? 400 : 200,
          target = Math.min(remain, Math.min(cap, Math.ceil(remain / (plan.path("terms").size() - i))));
      remain -= target;
      terms.add(
          M.valueToTree(
              Map.of(
                  "semester",
                  t.path("semester").asInt(),
                  "term",
                  t(t, "calendarTerm"),
                  "target",
                  target,
                  "cap",
                  cap)));
    }
    ObjectNode out = M.createObjectNode().put("unplanned", remain);
    out.set("terms", terms);
    return out;
  }

  public ObjectNode graduation(JsonNode plan, JsonNode a) {
    JsonNode p = points(), rules = data.path("meta").path("rules");
    boolean old = state.path("entryYear").asInt(2025) < 2016;
    ObjectNode general =
        state.has("generalBreakdown")
            ? state.path("generalBreakdown").deepCopy()
            : M.valueToTree(Map.of("required", 0, "elective", 0, "free", 0, "areas", 0));
    Map<String, String> categories = Map.of("교필", "required", "선필교", "elective", "자율", "free");
    for (JsonNode r : state.path("records"))
      if (passed(r) && categories.containsKey(t(r, "category"))) {
        String key = categories.get(t(r, "category"));
        general.put(key, n(general, key) + n(courses.get(t(r, "course")), "credits"));
      }
    ArrayNode major = M.createArrayNode();
    int legacy = 0;
    for (JsonNode r : state.path("records"))
      if (courses.get(t(r, "course")).path("legacy").asBoolean()) legacy++;
    JsonNode basis = context.hasEnrollment() ? state.path("enrollment") : plan;
    String primary = t(basis, "primary"), secondary = t(basis, "secondary");
    boolean singleMajor = primary.equals(secondary);
    List<String> graduationTracks = singleMajor ? List.of(primary) : List.of(primary, secondary);
    for (String u : graduationTracks) {
      ObjectNode counts =
          M.createObjectNode()
              .put("unit", u)
              .put("basic", 0)
              .put("required", 0)
              .put("elective", 0)
              .put("total", 0)
              .put("goal", singleMajor ? 78 : 39);
      ArrayNode ids = M.createArrayNode();
      for (JsonNode r : state.path("records")) {
        JsonNode c = courses.get(t(r, "course"));
        if (!c.path("official").asBoolean() || !passed(r) || !context.unit(r).equals(u)) continue;
        String cat = r.path("category").asText(majorCategory(context.membership(c, u)));
        if (cat.isEmpty()) cat = "전선";
        if (!MAJOR.contains(cat)) continue;
        String key = cat.equals("전기") ? "basic" : cat.equals("전필") ? "required" : "elective";
        counts.put("total", n(counts, "total") + n(c, "credits"));
        counts.put(key, n(counts, key) + n(c, "credits"));
        ids.add(t(c, "id"));
      }
      counts.set("recorded", ids);
      counts.put(
          "source",
          data.path("units")
              .path(u)
              .path("sources")
              .path("graduation")
              .path(0)
              .path("url")
              .asText(t(rules, "graduation")));
      major.add(counts);
    }
    ArrayNode req =
        M.valueToTree(
            List.of(
                Map.of(
                    "id",
                    "total",
                    "name",
                    "총 이수 학점",
                    "value",
                    n(a, "credits"),
                    "target",
                    old ? 140 : 130,
                    "unit",
                    "학점",
                    "source",
                    t(rules, "overall")),
                Map.of(
                    "id",
                    "points",
                    "name",
                    "비교과 포인트",
                    "value",
                    n(p, "total"),
                    "target",
                    n(p, "required"),
                    "unit",
                    "pt",
                    "source",
                    t(rules, "points")),
                Map.of(
                    "id",
                    "gpa",
                    "name",
                    "기록한 교과 평균 평점",
                    "value",
                    n(a, "gpa"),
                    "target",
                    2,
                    "unit",
                    "/ 4.5",
                    "source",
                    t(rules, "graduation"))));
    ObjectNode out =
        M.createObjectNode()
            .put("oldCohort", old)
            .put("hasDetailedGeneral", state.path("entryYear").asInt(2025) >= 2024)
            .put("legacyRecords", legacy)
            .put("basis", "입력 기록 기준의 참고 현황. 학교 졸업사정을 대신하지 않습니다.");
    out.set("requirements", req);
    out.set("major", major);
    out.set("general", general);
    out.set("point", p);
    out.set(
        "checks",
        state.has("graduationChecks") ? state.path("graduationChecks") : M.createArrayNode());
    return out;
  }
}
