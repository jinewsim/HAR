package kr.ac.hansung.har.academic;

import static kr.ac.hansung.har.advisor.AdvisorContext.*;

import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.*;
import java.io.IOException;
import java.util.*;
import org.springframework.core.io.ClassPathResource;

/** A checklist, not final degree certification. Evidence itemizes already counted credits. */
public final class GeneralEducation {
  private static final ObjectMapper M = new ObjectMapper();
  private static final JsonNode RULES = load();
  private static final JsonNode COURSES = RULES.required("courses");

  private GeneralEducation() {}

  private static JsonNode load() {
    try (var in = new ClassPathResource("academic/general-rules.json").getInputStream()) {
      return M.readTree(in);
    } catch (IOException e) {
      throw new ExceptionInInitializerError(e);
    }
  }

  static JsonNode rules() { return RULES.deepCopy(); }

  private static String normalized(String name) {
    return name.replaceAll("[\\s()·/]", "").replace("Ⅰ", "1").replace("Ⅱ", "2");
  }

  private static void identify(Set<String> ids, String name) {
    COURSES.properties().forEach(entry -> {
      if (normalized(entry.getValue().get(0).asText()).equals(normalized(name))) ids.add(entry.getKey());
    });
  }

  private static int credits(String id) { return COURSES.required(id).get(1).asInt(); }

  public static ObjectNode audit(JsonNode state, JsonNode graduation, JsonNode evidence, int limit) {
    int year = state.path("entryYear").asInt();
    String unit = t(state, "homeUnit");
    JsonNode general = graduation.required("general");
    ObjectNode report = M.createObjectNode().put("year", year).put("limit", limit)
        .put("majorLimit", limit).put("reserved", 0).put("supported", false);
    report.set("sources", RULES.required("sources").deepCopy());
    JsonNode total = graduation.at("/requirements/0");
    report.put("degreeGap", Math.max(0, n(total, "target") - n(total, "value")));
    var majors = report.putArray("majors");
    for (var major : graduation.required("major")) {
      double gap = Math.max(0, n(major, "goal") - n(major, "total"));
      ObjectNode m = majors.addObject().put("unit", t(major, "unit")).put("gap", gap);
      if (year >= 2017 && n(major, "goal") == 39) {
        m.put("basicGap", Math.max(0, 3 - n(major, "basic")));
        m.put("requiredGap", Math.max(0, 15 - n(major, "required")));
        m.put("electiveGap", Math.max(0, 21 - n(major, "elective")));
      }
    }
    var rule = list(RULES.required("cohorts")).stream()
        .filter(c -> year >= c.get("from").asInt() && year <= c.get("to").asInt())
        .findFirst().orElse(null);
    if (rule == null || !"freshman".equals(t(state, "entryType")) || unit.contains("미래플러스"))
      return report.put("notice", "편입·특별과정 또는 미확인 학번입니다. 개별 인정 내역을 확인하세요.");

    boolean global = year >= 2024 && unit.contains("글로벌인재");
    require(!evidence.has("englishExempt") || evidence.path("englishExempt").isBoolean());
    boolean exempt = year >= 2024 && !global && evidence.path("englishExempt").asBoolean();
    ArrayNode groups = (ArrayNode) (global ? RULES.required("globalGroups") : rule.required("groups")).deepCopy();
    if (year >= 2025 && unit.contains("상상력인재"))
      groups.set(4, M.createArrayNode().add("explore"));
    int target = rule.get("total").asInt();
    int required = rule.get("required").asInt() - (exempt ? 4 : 0);
    int elective = rule.get("elective").asInt();
    int areas = global ? 3 : rule.get("areas").asInt();
    double reqDone = n(general,"required"), elDone = n(general,"elective"), free = n(general,"free");
    double earned = reqDone + elDone + free;
    report.put("supported", true).put("target", target).put("earned", earned)
        .put("required", required).put("elective", elective).put("areaTarget", areas)
        .put("requiredDone", reqDone).put("electiveDone", elDone).put("free", free)
        .put("englishExempt", exempt);
    Set<String> passedIds = new HashSet<>();
    boolean detailed = evidence.has("passed");
    if (detailed) {
      require(evidence.path("passed").isArray());
      for (var id : evidence.path("passed"))
        require(id.isTextual() && COURSES.has(id.asText()) && passedIds.add(id.asText()));
      require(passedIds.stream().mapToInt(GeneralEducation::credits).sum() == n(state.path("generalBreakdown"), "required"));
    }
    Map<String, String> names = new HashMap<>();
    Map<String, JsonNode> imported = new HashMap<>();
    for (var c : state.path("schoolCourses")) {
      names.put(t(c,"id"), t(c,"name"));
      imported.put(t(c,"id"), c);
    }
    for (var r : state.path("records"))
      if (passed(r) && "교필".equals(t(r,"category")))
        identify(passedIds, names.getOrDefault(t(r,"course"), ""));
    boolean known = detailed || reqDone == 0 ||
        passedIds.stream().mapToInt(GeneralEducation::credits).sum() == reqDone;
    report.put("courseEvidence", known);
    var missing = report.putArray("missing");
    var checks = report.putArray("checks");
    int missingCredits = 0, firstMissing = 0;
    for (var group : groups) {
      String first = group.get(0).asText();
      boolean waived = exempt && Set.of("read","speak").contains(first);
      boolean done = list(group).stream().anyMatch(x -> passedIds.contains(x.asText()));
      var namesForGroup = new ArrayList<String>();
      int minimum = Integer.MAX_VALUE;
      for (var option : group) {
        namesForGroup.add(COURSES.required(option.asText()).get(0).asText());
        minimum = Math.min(minimum, credits(option.asText()));
      }
      String name = String.join(" / ", namesForGroup);
      String status = waived ? "면제" : done ? "이수" : known ? "미이수" : "기록 확인";
      checks.addObject().put("name", name).put("status", status).put("credits", minimum);
      if (!waived && !done && known) {
        missing.add(name);
        missingCredits += minimum;
        if (firstMissing == 0) firstMissing = minimum;
      }
    }

    int count = Math.min(general.path("areas").asInt(), (int) elDone);
    var distribution = report.putArray("distribution");
    var byArea = evidence.path("byArea");
    // Imported rows are separate from aggregate evidence. Only count passed courses.
    int[] recorded = new int[RULES.required("areas").size()];
    boolean classified = false;
    for (var r : state.path("records")) {
      if (!passed(r) || !"선필교".equals(t(r,"category"))) continue;
      var c = imported.get(t(r,"course"));
      if (c == null) continue;
      var index = RULES.path("areaCodes").path(t(c,"code"));
      if (index.isInt()) {
        recorded[index.intValue()] += c.required("credits").asInt();
        classified = true;
      }
    }
    if (byArea.isMissingNode() && classified && n(state.path("generalBreakdown"), "elective") == 0)
      byArea = M.valueToTree(new int[recorded.length]);
    if (!byArea.isMissingNode()) {
      require(byArea.isArray() && byArea.size() == RULES.path("areas").size());
      count = 0;
      int sum = 0;
      for (int i = 0; i < byArea.size(); i++) {
        var value = byArea.get(i);
        require(value.isIntegralNumber() && value.asDouble() >= 0 && value.asDouble() <= 200);
        int combined = value.asInt() + recorded[i];
        if (combined > 0) count++;
        sum += value.asInt();
        distribution.addObject().put("name", RULES.path("areas").get(i).asText()).put("credits", combined);
      }
      require(sum <= elDone && sum == n(state.path("generalBreakdown"), "elective"));
    }
    int areaGap = Math.max(0, areas - count);
    double requiredGap = Math.max(missingCredits, required - reqDone);
    double electiveGap = Math.max(0, elective - elDone - (year <= 2016 ? free : 0));
    double totalGap = Math.max(0, target - earned);
    // One course in each new area. 3 credits per course is a HAR planning estimate only.
    int distributionPlan = Math.max(3 * areaGap, (int) Math.ceil(electiveGap));
    int planned = (int) Math.ceil(Math.max(totalGap, requiredGap + distributionPlan));
    // Keep space for one missing compulsory course and one distribution course first.
    int firstBlock = firstMissing + (distributionPlan > 0 ? 3 : 0);
    int reserve = Math.min(limit, firstBlock > 0 ? firstBlock : Math.min(3, planned));
    report.put("needsNewArea", areaGap > 0)
        .put("reservedRequired", Math.min(firstMissing, reserve))
        .put("reservedDistribution", distributionPlan > 0 ? Math.max(0, reserve - firstMissing) : 0)
        .put("areaCount", count).put("areaGap", areaGap)
        .put("requiredGap", requiredGap).put("electiveGap", electiveGap)
        .put("totalGap", totalGap).put("minimumGap", Math.max(totalGap, requiredGap + electiveGap))
        .put("plannedGeneral", planned).put("reserved", reserve).put("majorLimit", limit - reserve);
    if (year < 2024 || unit.contains("상상력인재"))
      report.put("notice", "구과목 대체·학부별 특별 인정은 학교 확인이 필요합니다.");
    return report;
  }
}
