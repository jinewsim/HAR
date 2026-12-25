package kr.ac.hansung.har.advisor;

import static kr.ac.hansung.har.advisor.AdvisorContext.*;

import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.*;
import java.util.*;
import kr.ac.hansung.har.api.ApiException;

final class SchoolImportPreview {
  private static final ObjectMapper M = new ObjectMapper();

  static void check(boolean value) {
    if (!value) throw new ApiException(422, "INVALID_INPUT", "학교 가져오기 형식을 확인해 주세요.");
  }

  static String clean(String s, int limit) {
    String v = s.replaceAll("\\s+", " ").trim();
    check(v.length() <= limit);
    return v;
  }

  static String term(String s) {
    check(s.isEmpty() || s.matches("20\\d{2}[12]"));
    return s;
  }

  static String nameKey(String s) {
    return s.toLowerCase(Locale.ROOT).replaceAll("[\\s·ㆍ\\-()]", "");
  }

  static String hash(String s) {
    int h = 0x811c9dc5;
    for (int i = 0; i < s.length(); i++) {
      h ^= s.charAt(i);
      h *= 16777619;
    }
    return Integer.toUnsignedString(h, 16);
  }

  static String category(String s) {
    return switch (s) {
      case "전공기초" -> "전기";
      case "전공필수", "전공지정", "전공지정필수" -> "전필";
      case "전공선택" -> "전선";
      case "교양필수" -> "교필";
      case "선택필수교양", "선택필수" -> "선필교";
      case "자율선택", "일교" -> "자율";
      case "일반선택" -> "일선";
      default -> Set.of("전기", "전필", "전선", "교필", "선필교", "자율", "일선").contains(s) ? s : "일선";
    };
  }

  static String gradeText(String s) {
    s =
        s.trim()
            .toUpperCase(Locale.ROOT)
            .replace("A0", "A")
            .replace("B0", "B")
            .replace("C0", "C")
            .replace("D0", "D");
    s =
        switch (s) {
          case "PASS", "이수", "합격" -> "P";
          case "FAIL", "NONPASS", "불합격" -> "NP";
          case "4.5" -> "A+";
          case "4.0", "4" -> "A";
          case "3.5" -> "B+";
          case "3.0", "3" -> "B";
          case "2.5" -> "C+";
          case "2.0", "2" -> "C";
          case "1.5" -> "D+";
          case "1.0", "1" -> "D";
          case "0.0", "0" -> "F";
          default -> s;
        };
    check(Set.of("A+", "A", "B+", "B", "C+", "C", "D+", "D", "F", "P", "NP").contains(s));
    return s;
  }

  static JsonNode prepare(JsonNode raw, JsonNode state, JsonNode data, String defaultTerm) {
    check(defaultTerm.isEmpty() || defaultTerm.matches("20\\d{2}[12]"));
    check(
        raw.isObject()
            && t(raw, "schema").equals("har.school.capture")
            && raw.path("version").asInt() == 1
            && raw.path("courses").isArray()
            && raw.path("courses").size() <= 500
            && raw.path("points").isArray()
            && raw.path("points").size() <= 1000);
    String source = schoolSource(t(raw, "source"));
    ObjectNode packet =
        M.createObjectNode()
            .put("schema", "har.school.capture")
            .put("version", 1)
            .put("source", source)
            .put(
                "capturedAt",
                t(raw, "capturedAt").substring(0, Math.min(40, t(raw, "capturedAt").length())))
            .put("sample", raw.path("sample").asBoolean());
    ArrayNode cleanCourses = M.createArrayNode(),
        cleanPoints = M.createArrayNode(),
        issues = M.createArrayNode();
    for (JsonNode issue : raw.path("issues")) {
      if (issues.size() >= 100) break;
      issues.add(clean(issue.asText(), 250));
    }
    for (JsonNode c : raw.path("courses")) {
      String name = clean(t(c, "name"), 200);
      check(!name.isEmpty() && bounded(c.path("credits"), 0, 10));
      cleanCourses.add(
          M.createObjectNode()
              .put("name", name)
              .put("code", clean(t(c, "code"), 32).toUpperCase(Locale.ROOT))
              .put("grade", gradeText(t(c, "grade")))
              .put("credits", n(c, "credits"))
              .put("category", category(t(c, "category")))
              .put(
                  "trackOrder",
                  Set.of(1, 2).contains(c.path("trackOrder").asInt())
                      ? c.path("trackOrder").asInt()
                      : 0)
              .put("term", term(t(c, "term"))));
    }
    for (JsonNode p : raw.path("points")) {
      String name = clean(t(p, "name"), 200), status = clean(t(p, "status"), 40);
      check(!name.isEmpty() && bounded(p.path("points"), 0, 200));
      cleanPoints.add(
          M.createObjectNode()
              .put("name", name)
              .put("points", n(p, "points"))
              .put("term", term(t(p, "term")))
              .put("status", status)
              .put("ledgerKey", t(p, "ledgerKey").matches("\\d{1,10}") ? t(p, "ledgerKey") : "")
              .put(
                  "approved",
                  Set.of("승인", "승인완료", "지급", "지급완료", "이수", "이수완료", "확정", "원장반영").contains(status)));
    }
    packet.set("pointCarry", NullNode.getInstance());
    if (raw.hasNonNull("pointCarry")) {
      JsonNode p = raw.path("pointCarry");
      check(
          source.startsWith("https://hsportal.hansung.ac.kr/")
              && t(p, "term").matches("20\\d{2}[12]")
              && bounded(p.path("points"), 0, 200));
      packet.set(
          "pointCarry",
          M.createObjectNode()
              .put("term", t(p, "term"))
              .put("points", n(p, "points"))
              .put("source", source));
    }
    packet.set("courses", cleanCourses);
    packet.set("points", cleanPoints);
    packet.set("issues", issues);
    SortedSet<String> termSet = new TreeSet<>();
    for (JsonNode c : cleanCourses) if (!t(c, "term").isEmpty()) termSet.add(t(c, "term"));
    List<String> ordered = new ArrayList<>(termSet);
    boolean gap = false;
    for (int i = 1; i < ordered.size(); i++)
      if (termIndex(ordered.get(i)) - termIndex(ordered.get(i - 1)) > 1) gap = true;
    boolean sequential = gap && ordered.size() <= 8;
    if (sequential) issues.add("달력 연도에 공백이 있어 이수 학기 순서로 재학 학기를 배정했어요. 휴학·계절학기 이력과 대조해 주세요.");
    ArrayNode rows = M.createArrayNode(), points = M.createArrayNode();
    int i = 0;
    for (JsonNode c : cleanCourses) {
      JsonNode match = null;
      List<JsonNode> names = new ArrayList<>();
      for (JsonNode official : data.path("courses")) {
        if (!t(c, "code").isEmpty() && t(c, "code").equals(t(official, "code"))) match = official;
        if (nameKey(t(c, "name")).equals(nameKey(t(official, "name")))) names.add(official);
      }
      if (match == null && t(c, "code").isEmpty() && names.size() == 1) match = names.get(0);
      boolean conflict = match != null && n(match, "credits") != n(c, "credits"),
          official = match != null && !conflict;
      String
          id =
              official
                  ? t(match, "id")
                  : "school-" + hash(t(c, "code").isEmpty() ? nameKey(t(c, "name")) : t(c, "code")),
          term = t(c, "term").isEmpty() ? defaultTerm : t(c, "term");
      int computed =
          sequential
              ? ordered.indexOf(term) + 1
              : term.isEmpty()
                  ? 0
                  : (Integer.parseInt(term.substring(0, 4)) - state.path("entryYear").asInt(2025))
                          * 2
                      + Integer.parseInt(term.substring(4));
      ObjectNode r = c.deepCopy();
      r.put("term", term);
      r.put("semester", computed >= 1 && computed <= 8 ? computed : state.path("semester").asInt());
      r.put("course", id);
      r.put("official", official);
      r.put("key", "c" + i++);
      r.put("selected", true);
      r.set("unit", NullNode.getInstance());
      r.set("custom", NullNode.getInstance());
      List<String> warnings = new ArrayList<>();
      if (t(c, "term").isEmpty()) warnings.add("학기 확인 필요");
      if (conflict) warnings.add("공식 목록과 학점이 달라 별도 이력으로 보관");
      if (!official) warnings.add("가져온 교과 · 전공 인정은 별도 확인");
      if (computed < 1 || computed > 8) warnings.add("재학 학기 확인 필요");
      r.put("warning", String.join(" · ", warnings));
      if (official && Set.of("전기", "전필", "전선").contains(t(c, "category"))) {
        String allocated =
            c.path("trackOrder").asInt() == 1
                ? (state.path("semester").asInt()>2 && state.path("enrollment").isObject()?t(state.path("enrollment"),"primary"):t(state,"track"))
                : c.path("trackOrder").asInt() == 2 ? (state.path("semester").asInt()>2 && state.path("enrollment").isObject()?t(state.path("enrollment"),"secondary"):t(state,"secondaryTrack")) : "";
        String unit =
            has(match.path("units"), allocated)
                ? allocated
                : has(match.path("units"), (state.path("semester").asInt()>2 && state.path("enrollment").isObject()?t(state.path("enrollment"),"primary"):t(state,"track")))
                    ? (state.path("semester").asInt()>2 && state.path("enrollment").isObject()?t(state.path("enrollment"),"primary"):t(state,"track"))
                    : has(match.path("units"), (state.path("semester").asInt()>2 && state.path("enrollment").isObject()?t(state.path("enrollment"),"secondary"):t(state,"secondaryTrack")))
                        ? (state.path("semester").asInt()>2 && state.path("enrollment").isObject()?t(state.path("enrollment"),"secondary"):t(state,"secondaryTrack"))
                        : match.path("units").path(0).asText();
        r.put("unit", unit);
      }
      if (!official)
        r.set(
            "custom",
            M.createObjectNode()
                .put("id", id)
                .put("code", t(c, "code"))
                .put("name", t(c, "name"))
                .put("credits", n(c, "credits"))
                .put("source", source));
      rows.add(r);
    }
    Map<String, List<ObjectNode>> groups = new HashMap<>();
    for (JsonNode r : rows)
      groups.computeIfAbsent(t(r, "course"), k -> new ArrayList<>()).add((ObjectNode) r);
    for (List<ObjectNode> group : groups.values())
      if (group.size() > 1) {
        group.sort(Comparator.comparing((ObjectNode r) -> t(r, "term")).reversed());
        for (int j = 0; j < group.size(); j++) {
          group.get(j).put("selected", j == 0);
          group.get(j).put("warning", t(group.get(j), "warning") + " · 동일 과목 여러 내역: 반영할 한 건 확인");
        }
      }
    i = 0;
    for (JsonNode p : cleanPoints) {
      ObjectNode r = p.deepCopy();
      r.put("key", "p" + i++);
      r.put("term", t(p, "term").isEmpty() ? defaultTerm : t(p, "term"));
      r.put("selected", !Set.of("반려", "취소", "미승인").contains(t(p, "status")));
      points.add(r);
    }
    ObjectNode out = M.createObjectNode();
    out.set("packet", packet);
    out.set("courses", rows);
    out.set("points", points);
    return out;
  }
}
