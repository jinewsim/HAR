package kr.ac.hansung.har.advisor;

import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.*;
import java.time.*;
import java.util.*;
import kr.ac.hansung.har.api.ApiException;

/** Request-scoped Java implementation. It never executes another runtime. */
final class NativeAdvisorEngine {
  private static final ObjectMapper M = new ObjectMapper();
  private static final Set<String> MAJOR = Set.of("전기", "전필", "전선");
  private final JsonNode data, state;
  private final Map<String, JsonNode> courses = new LinkedHashMap<>();
  private final LocalDate today;

  NativeAdvisorEngine(JsonNode data, JsonNode state) {
    this(data, state, LocalDate.now(ZoneId.of("Asia/Seoul")));
  }

  NativeAdvisorEngine(JsonNode data, JsonNode state, LocalDate today) {
    this.data = data;
    this.state = state;
    this.today = today;
    for (JsonNode c : data.path("courses")) courses.put(t(c, "id"), c);
    for (JsonNode c : data.path("legacyCourses")) courses.put(t(c, "id"), c);
    for (JsonNode c : state.path("schoolCourses")) {
      ObjectNode copy = c.deepCopy();
      copy.put("official", false);
      copy.put("legacy", false);
      copy.put("track", "all");
      copy.set("skills", M.valueToTree(List.of(0, 0, 0, 0, 0)));
      courses.put(t(c, "id"), copy);
    }
    validate();
  }

  static String t(JsonNode n, String key) {
    return n.path(key).asText("");
  }

  static double n(JsonNode node, String key) {
    return node.path(key).asDouble();
  }

  static List<JsonNode> list(JsonNode node) {
    List<JsonNode> r = new ArrayList<>();
    node.forEach(r::add);
    return r;
  }

  static boolean has(JsonNode array, String value) {
    for (JsonNode n : array) if (n.asText().equals(value)) return true;
    return false;
  }

  static double grade(String g) {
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

  static boolean passed(JsonNode r) {
    return t(r, "grade").equals("P") || grade(t(r, "grade")) > 0;
  }

  static void require(boolean condition) {
    if (!condition) throw new ApiException(422, "INVALID_STATE", "학업 기록의 필수 값·성적·학기를 확인해 주세요.");
  }

  static boolean bounded(JsonNode x, double min, double max) {
    return x.isNumber()
        && Double.isFinite(x.asDouble())
        && x.asDouble() >= min
        && x.asDouble() <= max;
  }

  static boolean text(JsonNode x, int max) {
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
    if (state.has("secondaryTrack")) require(validTrack(t(state, "secondaryTrack")));
    if(state.has("trackScenario")) require(Set.of("enrolled","compare").contains(t(state,"trackScenario")));
    if(state.has("enrollment")) {
      JsonNode e=state.path("enrollment");
      require(e.isObject() && data.path("tracks").has(t(e,"primary")) && data.path("tracks").has(t(e,"secondary")) && !t(e,"primary").equals(t(e,"secondary")) && t(e,"source").equals("manual"));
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
      require(
          p.path("id").isTextual()
              && data.path("jobs").has(t(p, "job"))
              && data.path("tracks").has(t(p, "primary"))
              && data.path("tracks").has(t(p, "secondary"))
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

  boolean validTrack(String id) {
    return id.equals("auto") || data.path("tracks").has(id);
  }

  static String schoolSource(String source) {
    try {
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

  String unit(JsonNode r) {
    return r.hasNonNull("unit") && !t(r, "unit").isEmpty()
        ? t(r, "unit")
        : t(courses.get(t(r, "course")), "unit");
  }

  JsonNode membership(JsonNode c, String u) {
    JsonNode fallback = MissingNode.getInstance();
    for (JsonNode m : c.path("memberships"))
      if (t(m, "unit").equals(u)) {
        if (fallback.isMissingNode()) fallback = m;
        if (!t(m, "source").contains("info.hansung")) return m;
      }
    return fallback;
  }

  ObjectNode analysis() {
    double[] raw = new double[5];
    List<String> fields = new ArrayList<>();
    data.path("fields").fieldNames().forEachRemaining(fields::add);
    double[] hours = new double[fields.size()];
    double credits = 0, gradeSum = 0, denominator = 0, totalHours = 0;
    Set<String> completed = new LinkedHashSet<>();
    for (JsonNode r : state.path("records")) {
      JsonNode c = courses.get(t(r, "course"));
      double g = grade(t(r, "grade")), cr = n(c, "credits");
      if (passed(r)) {
        credits += cr;
        completed.add(t(c, "id"));
      }
      gradeSum += g * cr;
      if (!Set.of("P", "NP").contains(t(r, "grade"))) denominator += cr;
      for (int i = 0; i < 5; i++) raw[i] += c.path("skills").path(i).asDouble() * g / 4.5;
      int idx = fields.indexOf(t(c, "track"));
      if (idx >= 0) hours[idx] += n(r, "hours");
      totalHours += n(r, "hours");
    }
    for (JsonNode a : state.path("activities")) {
      for (int i = 0; i < 5; i++) raw[i] += a.path("skills").path(i).asDouble();
      int idx = fields.indexOf(t(a, "track"));
      if (idx >= 0) hours[idx] += n(a, "hours");
      totalHours += n(a, "hours");
    }
    int[] scores = new int[5], gaps = new int[5];
    JsonNode job = data.path("jobs").path(t(state, "job")), target = job.path("target");
    double ready = 0;
    int strongest = 0, need = 0;
    for (int i = 0; i < 5; i++) {
      scores[i] = (int) Math.round(100 * (1 - Math.exp(-raw[i] / 145)));
      gaps[i] = Math.max(0, target.path(i).asInt() - scores[i]);
      ready += Math.min(1, scores[i] / target.path(i).asDouble());
      if (scores[i] > scores[strongest]) strongest = i;
      if (gaps[i] > gaps[need]) need = i;
    }
    List<ObjectNode> tracks = new ArrayList<>();
    data.path("tracks")
        .fields()
        .forEachRemaining(
            e -> {
              ObjectNode track = e.getValue().deepCopy();
              track.put("id", e.getKey());
              double sum = 0, priority = 0;
              for (JsonNode skill : track.path("skills")) {
                sum += scores[skill.asInt()];
                priority += gaps[skill.asInt()];
              }
              track.put(
                  "fit",
                  Math.min(
                      98,
                      Math.round(sum / 2 * .55 + (has(job.path("tracks"), e.getKey()) ? 37 : 15))));
              track.put("priority", priority);
              tracks.add(track);
            });
    tracks.sort(Comparator.comparingInt((ObjectNode x) -> x.path("fit").asInt()).reversed());
    return M.valueToTree(
        Map.ofEntries(
            Map.entry("scores", scores),
            Map.entry("target", target),
            Map.entry("gaps", gaps),
            Map.entry("readiness", Math.round(ready / 5 * 100)),
            Map.entry("strongest", strongest),
            Map.entry("need", need),
            Map.entry("hours", hours),
            Map.entry("credits", credits + n(state, "generalCredits")),
            Map.entry("majorCredits", credits),
            Map.entry("gpa", denominator > 0 ? gradeSum / denominator : 0),
            Map.entry("completed", completed),
            Map.entry("tracks", tracks),
            Map.entry("totalHours", totalHours)));
  }

  boolean grad(JsonNode c, String u) {
    for (JsonNode p : data.path("units").path(u).path("review").path("graduationCoursePatterns"))
      if (t(c, "name")
          .replaceAll("\\s", "")
          .toLowerCase(Locale.ROOT)
          .contains(p.asText().replaceAll("\\s", "").toLowerCase(Locale.ROOT))) return true;
    return false;
  }

  record Choice(JsonNode course, String unit, double priority) {}

  boolean hasEnrollment() { return state.path("semester").asInt()>2 && state.path("enrollment").isObject(); }

  String automaticSecondary(String primary,JsonNode job) {
    JsonNode base=data.path("tracks").path(primary);
    List<String> eligible=new ArrayList<>(),peers=new ArrayList<>();
    data.path("tracks").fields().forEachRemaining(e->{String id=e.getKey();JsonNode t=e.getValue();if(!id.equals(primary)&&!t.path("legacy").asBoolean()&&!id.equals("selfdesigned")&&(t.path("special").asText().isEmpty()||t.path("college").equals(base.path("college")))){eligible.add(id);if(t.path("college").equals(base.path("college")))peers.add(id);}});
    String best="";int bestScore=Integer.MIN_VALUE;
    for(String id:peers.isEmpty()?eligible:peers) {
      JsonNode candidate=data.path("tracks").path(id);int score=0,index=0;
      for(JsonNode track:job.path("tracks")){if(track.asText().equals(id))score+=1000-index;index++;}
      if(candidate.path("faculty").equals(base.path("faculty")))score+=100;
      if(candidate.path("field").equals(base.path("field")))score+=50;
      for(JsonNode skill:candidate.path("skills"))for(JsonNode x:base.path("skills"))if(skill.equals(x))score+=10;
      if(score>bestScore){best=id;bestScore=score;}
    }
    if(!best.isEmpty())return best;
    for(JsonNode track:job.path("tracks"))if(!track.asText().equals(primary))return track.asText();
    return primary.equals("web")?"mobile":"web";
  }

  ObjectNode roadmap() {
    JsonNode a = analysis(), job = data.path("jobs").path(t(state, "job"));
    String
        primary =
            t(state, "track").equals("auto")
                ? job.path("tracks").path(0).asText()
                : t(state, "track"),
        requested = state.path("secondaryTrack").asText("auto"),
        secondary = requested;
    if(t(state,"track").equals("auto"))for(JsonNode track:job.path("tracks"))if(data.path("tracks").path(track.asText()).path("faculty").asText().equals(t(state,"homeUnit"))){primary=track.asText();break;}
    if(requested.equals("auto") || requested.equals(primary))secondary=automaticSecondary(primary,job);
    if(hasEnrollment() && !t(state,"trackScenario").equals("compare")) { primary=t(state.path("enrollment"),"primary"); secondary=t(state.path("enrollment"),"secondary"); }
    List<String> preferred = List.of(primary, secondary);
    Set<String> done = new HashSet<>(), satisfied = new HashSet<>(), usedPrograms = new HashSet<>();
    a.path("completed").forEach(x -> done.add(x.asText()));
    state.path("activities").forEach(x -> usedPrograms.add(t(x, "program")));
    Map<String, Double> earned = new LinkedHashMap<>(), targets = new HashMap<>();
    for (String u : preferred) {
      double sum = 0;
      for (JsonNode r : state.path("records"))
        if (passed(r)
            && (!r.has("category") || MAJOR.contains(t(r, "category")))
            && unit(r).equals(u)
            && !courses.get(t(r, "course")).path("legacy").asBoolean())
          sum += n(courses.get(t(r, "course")), "credits");
      earned.put(u, sum);
      targets.put(u, Math.max(39, sum));
      for (JsonNode r : state.path("records"))
        if (passed(r) && unit(r).equals(u) && grad(courses.get(t(r, "course")), u))
          satisfied.add(u);
    }
    List<JsonNode> candidates =
        list(data.path("courses")).stream()
            .filter(
                c ->
                    preferred.stream().anyMatch(u -> has(c.path("units"), u))
                        && !done.contains(t(c, "id")))
            .toList();
    ArrayNode terms = M.createArrayNode();
    ObjectNode allocation = M.createObjectNode();
    int entry =
        today.getYear()
            - (today.getMonthValue() < 3 ? 1 : 0)
            - (state.path("semester").asInt() - 1) / 2;
    for (int sem = state.path("semester").asInt(); sem <= 8; sem++) {
      int year = entry + (sem - 1) / 2, season = sem % 2 == 1 ? 1 : 2;
      List<Choice> choices = new ArrayList<>();
      for (JsonNode c : candidates)
        if (!done.contains(t(c, "id")))
          for (String u : preferred) {
            boolean need = !satisfied.contains(u) && grad(c, u);
            if (!has(c.path("units"), u) || (earned.get(u) >= targets.get(u) && !need)) continue;
            JsonNode m = membership(c, u);
            if (m.isMissingNode()
                || n(m, "year") > Math.ceil(sem / 2.0)
                || (n(m, "semester") != 0 && n(m, "semester") != season)) continue;
            double priority =
                (need ? 5000 : 0)
                    + (t(m, "category").equals("전필")
                        ? 3000
                        : t(m, "category").equals("전기") ? 2500 : 1000)
                    + (u.equals(preferred.get(0)) ? 120 : 0)
                    + (targets.get(u) - earned.get(u)) * 5;
            for (int i = 0; i < 5; i++)
              priority += c.path("skills").path(i).asDouble() * a.path("gaps").path(i).asDouble();
            choices.add(new Choice(c, u, priority));
          }
      choices.sort(
          Comparator.comparingDouble(Choice::priority)
              .reversed()
              .thenComparing(x -> t(x.course(), "code")));
      ArrayNode selected = M.createArrayNode();
      ObjectNode units = M.createObjectNode();
      double credits = 0;
      for (Choice choice : choices) {
        JsonNode c = choice.course();
        String u = choice.unit(), id = t(c, "id");
        boolean need = !satisfied.contains(u) && grad(c, u);
        if (done.contains(id)
            || (earned.get(u) >= targets.get(u) && !need)
            || credits + n(c, "credits") > n(state, "creditLimit")
            || (satisfied.contains(u) && grad(c, u))) continue;
        selected.add(id);
        if (grad(c, u)) satisfied.add(u);
        units.put(id, u);
        allocation.put(id, u);
        credits += n(c, "credits");
        earned.put(u, earned.get(u) + n(c, "credits"));
        done.add(id);
      }
      ObjectNode term =
          M.createObjectNode()
              .put("semester", sem)
              .put("calendarTerm", "" + year + season)
              .put("credits", credits);
      term.set("courses", selected);
      term.set("units", units);
      List<JsonNode> programs = new ArrayList<>();
      for (JsonNode p : data.path("programs")) {
        String start = t(p, "start");
        if (usedPrograms.contains(t(p, "id"))
            || start.length() < 7
            || t(p, "deadline").compareTo(today.toString()) < 0) continue;
        int py = Integer.parseInt(start.substring(0, 4)),
            pm = Integer.parseInt(start.substring(5, 7));
        if (py - (pm < 3 ? 1 : 0) != year || (pm >= 3 && pm <= 8 ? 1 : 2) != season) continue;
        if (!t(p, "track").equals("all")
            && preferred.stream()
                .noneMatch(u -> t(data.path("tracks").path(u), "field").equals(t(p, "track"))))
          continue;
        boolean wrongCollege = false;
        for (JsonNode col : data.path("colleges"))
          if (t(p, "institution").contains(col.asText())
              && preferred.stream()
                  .noneMatch(u -> t(data.path("tracks").path(u), "college").equals(col.asText())))
            wrongCollege = true;
        if (wrongCollege) continue;
        if (t(p, "name").matches(".*(외국인|유학생).*")
            && preferred.stream()
                .noneMatch(u -> t(data.path("tracks").path(u), "special").contains("외국인")))
          continue;
        programs.add(p);
      }
      programs.sort(Comparator.comparingDouble((JsonNode p) -> n(p, "points")).reversed());
      if (!programs.isEmpty()) {
        String id = t(programs.get(0), "id");
        term.put("program", id);
        usedPrograms.add(id);
      }
      terms.add(term);
    }
    ArrayNode shortfalls = M.createArrayNode(), remaining = M.createArrayNode();
    Set<String> shortUnits = new HashSet<>();
    for (String u : preferred)
      if (earned.get(u) < targets.get(u)) {
        shortUnits.add(u);
        shortfalls.add(
            M.createObjectNode().put("unit", u).put("credits", targets.get(u) - earned.get(u)));
      }
    for (JsonNode c : candidates)
      if (!done.contains(t(c, "id")) && shortUnits.stream().anyMatch(u -> has(c.path("units"), u)))
        remaining.add(t(c, "id"));
    double total = 0;
    for (JsonNode term : terms) total += n(term, "credits");
    ObjectNode out =
        M.createObjectNode()
            .put("primary", primary)
            .put("secondary", secondary)
            .put("totalCredits", total)
            .put("courseBasis", "official")
            .put("note", "공식 교과·권장 학년/학기를 참고한 계획. 미래 개설, 선수조건, 이수 인정은 학교 확인 필요.");
    out.set("terms", terms);
    out.set("remaining", remaining);
    out.set("shortfalls", shortfalls);
    out.set("allocation", allocation);
    return out;
  }

  String currentTerm() {
    return ""
        + (today.getYear() - (today.getMonthValue() < 3 ? 1 : 0))
        + (today.getMonthValue() >= 3 && today.getMonthValue() <= 8 ? 1 : 2);
  }

  static int termIndex(String term) {
    return Integer.parseInt(term.substring(0, 4)) * 2 + Integer.parseInt(term.substring(4));
  }

  int cap(String term) {
    return state.path("semester").asInt() + termIndex(term) - termIndex(currentTerm()) == 8
        ? 400
        : 200;
  }

  ObjectNode points() {
    String term = currentTerm(),
        previous =
            term.endsWith("1")
                ? (Integer.parseInt(term.substring(0, 4)) - 1) + "2"
                : term.substring(0, 4) + "1";
    int required =
        state.path("entryYear").asInt(2025) < 2016
            ? 0
            : t(state, "entryType").equals("transfer") ? 400 : 800;
    double total = n(state, "pointBaseline"), pending = 0;
    Map<String, Double> byTerm = new LinkedHashMap<>();
    for (JsonNode p : state.path("pointEntries")) {
      if (p.path("approved").asBoolean()) {
        total += n(p, "points");
        byTerm.merge(t(p, "term"), n(p, "points"), Double::sum);
      } else pending += n(p, "points");
    }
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

  ObjectNode pointPlan(JsonNode plan) {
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
          target = Math.min(cap, Math.ceil(remain / (plan.path("terms").size() - i)));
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

  ObjectNode graduation(JsonNode plan) {
    JsonNode a = analysis(), p = points(), rules = data.path("meta").path("rules");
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
    List<String> graduationTracks=hasEnrollment()?List.of(t(state.path("enrollment"),"primary"),t(state.path("enrollment"),"secondary")):List.of(t(plan,"primary"),t(plan,"secondary"));
    for (String u : graduationTracks) {
      ObjectNode counts =
          M.createObjectNode()
              .put("unit", u)
              .put("basic", 0)
              .put("required", 0)
              .put("elective", 0)
              .put("total", 0)
              .put("goal", 39);
      ArrayNode ids = M.createArrayNode();
      for (JsonNode r : state.path("records")) {
        JsonNode c = courses.get(t(r, "course"));
        if (!c.path("official").asBoolean() || !passed(r) || !unit(r).equals(u)) continue;
        String cat = r.path("category").asText(membership(c, u).path("category").asText("전선"));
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

  ObjectNode projection(JsonNode plan) {
    ObjectNode copy = state.deepCopy();
    ArrayNode records = copy.withArray("records");
    Set<String> seen = new HashSet<>();
    for (JsonNode r : records) if (passed(r)) seen.add(t(r, "course"));
    for (JsonNode term : plan.path("terms"))
      for (JsonNode id : term.path("courses"))
        if (seen.add(id.asText())) {
          for (int i = records.size() - 1; i >= 0; i--)
            if (t(records.get(i), "course").equals(id.asText())) records.remove(i);
          records.add(
              M.valueToTree(
                  Map.of(
                      "id",
                      "p-" + id.asText(),
                      "course",
                      id.asText(),
                      "grade",
                      "B+",
                      "semester",
                      term.path("semester").asInt(),
                      "hours",
                      30,
                      "unit",
                      term.path("units")
                          .path(id.asText())
                          .asText(t(courses.get(id.asText()), "unit")))));
        } /* Forecast semesters can exceed current semester; analyze directly without revalidation. */
    return new NativeAdvisorEngine(data, copy, true, today).analysis();
  }

  private NativeAdvisorEngine(JsonNode data, JsonNode state, boolean forecast, LocalDate date) {
    this.data = data;
    this.state = state;
    this.today = date;
    for (JsonNode c : data.path("courses")) courses.put(t(c, "id"), c);
    for (JsonNode c : data.path("legacyCourses")) courses.put(t(c, "id"), c);
    for (JsonNode c : state.path("schoolCourses")) {
      ObjectNode x = c.deepCopy();
      x.set("skills", M.valueToTree(List.of(0, 0, 0, 0, 0)));
      x.put("track", "all");
      courses.put(t(c, "id"), x);
    }
  }

  JsonNode compute(String operation) {
    JsonNode plan;
    return switch (operation) {
      case "analysis" -> analysis();
      case "roadmap" -> roadmap();
      case "graduation" -> graduation(roadmap());
      case "advice" -> {
        plan = roadmap();
        ObjectNode out = M.createObjectNode();
        out.set("analysis", analysis());
        out.set("roadmap", plan);
        out.set("graduation", graduation(plan));
        out.set("points", points());
        out.set("pointPlan", pointPlan(plan));
        out.set("projection", projection(plan));
        yield out;
      }
      default -> throw new ApiException(404, "NOT_FOUND", "지원하지 않는 분석입니다.");
    };
  }
}
