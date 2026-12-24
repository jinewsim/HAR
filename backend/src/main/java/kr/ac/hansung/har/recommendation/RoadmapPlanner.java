package kr.ac.hansung.har.recommendation;

import static kr.ac.hansung.har.advisor.AdvisorContext.*;
import kr.ac.hansung.har.advisor.AdvisorContext;
import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.*;
import java.time.*;
import java.util.*;

public final class RoadmapPlanner {
  private static final ObjectMapper M = new ObjectMapper();
  private final JsonNode data, state;
  private final Map<String, JsonNode> courses;
  private final AdvisorContext context;

  public RoadmapPlanner(AdvisorContext context) {
    this.context = context;
    this.data = context.data;
    this.state = context.state;
    this.courses = context.courses;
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

  record Keyword(String word, int rank) {}

  // 팀 자체 기준: frontend/src/domain/recommendation/restrictions.js와 같은 규칙이다.
  static final java.util.regex.Pattern RESTRICTED =
      java.util.regex.Pattern.compile(
          "IPP|인턴십|현장실습|상상더학기",
          java.util.regex.Pattern.CASE_INSENSITIVE | java.util.regex.Pattern.UNICODE_CASE);
  static final String RESTRICTED_PLACED =
      "전공필수라 계획에 넣었지만 별도 신청·선발이 필요해요. 학과 공지를 확인해 주세요.";
  static final String RESTRICTED_EXCLUDED =
      "별도 신청·선발이 필요한 과목이라 자동 배치에서 뺐어요. 원하면 직접 추가해 주세요.";

  // 학과 홈페이지 원본의 "전공필수" 등은 줄임말로 맞춰 읽는다(restrictions.js majorCategory와 같음).
  static final Map<String, String> CATEGORY_ALIASES =
      Map.of("전공필수", "전필", "전공기초", "전기", "전공선택", "전선", "전선(상호)", "전선");

  static String majorCategory(JsonNode membership) {
    String category = t(membership, "category");
    return CATEGORY_ALIASES.getOrDefault(category, category);
  }

  static boolean restricted(JsonNode course) {
    return RESTRICTED.matcher(t(course, "name")).find();
  }

  // 팀 자체 기준: frontend/src/domain/recommendation/job-focus.js와 같은 규칙이다.
  static final int[] JOB_FOCUS_WEIGHT = {300, 150};
  static final Set<String> ROLE_WORDS =
      Set.of("엔지니어", "기획자", "전문가", "분석가", "개발자", "담당자", "디자이너", "사업개발자", "md");

  static String normalize(String text) {
    return text.replaceAll("\\s", "").toLowerCase(Locale.ROOT);
  }

  List<Keyword> jobKeywords(JsonNode job) {
    Map<String, Integer> words = new LinkedHashMap<>();
    java.util.function.BiConsumer<String, Integer> add =
        (text, rank) -> {
          String word = normalize(text);
          if (word.length() >= 2 && !ROLE_WORDS.contains(word)) words.putIfAbsent(word, rank);
        };
    for (String part : t(job, "name").split("[·,/\\s]+")) add.accept(part, 0);
    int index = 0;
    for (JsonNode id : job.path("tracks")) {
      for (String part : t(data.path("tracks").path(id.asText()), "keywords").split("[·,/]+"))
        add.accept(part, index == 0 ? 0 : 1);
      index++;
    }
    List<Keyword> out = new ArrayList<>();
    words.forEach((word, rank) -> out.add(new Keyword(word, rank)));
    return out;
  }

  static int jobFocus(JsonNode course, List<Keyword> keywords) {
    String name = normalize(t(course, "name"));
    int rank = JOB_FOCUS_WEIGHT.length;
    for (Keyword k : keywords) if (name.contains(k.word())) rank = Math.min(rank, k.rank());
    return rank < JOB_FOCUS_WEIGHT.length ? JOB_FOCUS_WEIGHT[rank] : 0;
  }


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

  public ObjectNode roadmap(JsonNode a) {
    JsonNode job = data.path("jobs").path(t(state, "job"));
    String
        primary =
            t(state, "track").equals("auto")
                ? job.path("tracks").path(0).asText()
                : t(state, "track"),
        requested = state.path("secondaryTrack").asText("auto"),
        secondary = requested;
    if(t(state,"track").equals("auto"))for(JsonNode track:job.path("tracks"))if(data.path("tracks").path(track.asText()).path("faculty").asText().equals(t(state,"homeUnit"))){primary=track.asText();break;}
    if(requested.equals("auto") || requested.equals(primary))secondary=automaticSecondary(primary,job);
    if(context.hasEnrollment() && !t(state,"trackScenario").equals("compare")) { primary=t(state.path("enrollment"),"primary"); secondary=t(state.path("enrollment"),"secondary"); }
    List<String> preferred = List.of(primary, secondary);
    Set<String> done = new HashSet<>(), satisfied = new HashSet<>(), usedPrograms = new HashSet<>();
    a.path("completed").forEach(x -> done.add(x.asText()));
    List<Keyword> keywords = jobKeywords(job);
    // 과목 ID가 달라도 이름이 같은 과목은 한 번만 추천한다(이미 이수한 과목 포함).
    Set<String> takenNames = new HashSet<>();
    for (String id : done) if (courses.get(id) != null) takenNames.add(normalize(t(courses.get(id), "name")));
    state.path("activities").forEach(x -> usedPrograms.add(t(x, "program")));
    Map<String, Double> earned = new LinkedHashMap<>(), targets = new HashMap<>();
    for (String u : preferred) {
      double sum = 0;
      for (JsonNode r : state.path("records"))
        if (passed(r)
            && (!r.has("category") || MAJOR.contains(t(r, "category")))
            && context.unit(r).equals(u)
            && !courses.get(t(r, "course")).path("legacy").asBoolean())
          sum += n(courses.get(t(r, "course")), "credits");
      earned.put(u, sum);
      targets.put(u, Math.max(39, sum));
      for (JsonNode r : state.path("records"))
        if (passed(r) && context.unit(r).equals(u) && grad(courses.get(t(r, "course")), u))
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
        context.today.getYear()
            - (context.today.getMonthValue() < 3 ? 1 : 0)
            - (state.path("semester").asInt() - 1) / 2;
    for (int sem = state.path("semester").asInt(); sem <= 8; sem++) {
      int year = entry + (sem - 1) / 2, season = sem % 2 == 1 ? 1 : 2;
      List<Choice> choices = new ArrayList<>();
      for (JsonNode c : candidates)
        if (!done.contains(t(c, "id")))
          for (String u : preferred) {
            boolean need = !satisfied.contains(u) && grad(c, u);
            if (!has(c.path("units"), u) || (earned.get(u) >= targets.get(u) && !need)) continue;
            JsonNode m = context.membership(c, u);
            if (m.isMissingNode()
                || n(m, "year") > Math.ceil(sem / 2.0)
                || (n(m, "semester") != 0 && n(m, "semester") != season)) continue;
            // 신청·선발 과목은 전공필수이거나 졸업필수일 때만 자동 배치한다.
            if (restricted(c) && !majorCategory(m).equals("전필") && !need) continue;
            double priority =
                (need ? 5000 : 0)
                    + (majorCategory(m).equals("전필")
                        ? 3000
                        : majorCategory(m).equals("전기") ? 2500 : 1000)
                    + (u.equals(preferred.get(0)) ? 120 : 0)
                    + (targets.get(u) - earned.get(u)) * 5
                    + jobFocus(c, keywords);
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
            || takenNames.contains(normalize(t(c, "name")))
            || (satisfied.contains(u) && grad(c, u))) continue;
        selected.add(id);
        takenNames.add(normalize(t(c, "name")));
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
            || t(p, "deadline").compareTo(context.today.toString()) < 0
            || (!t(p, "end").isEmpty() && t(p, "end").compareTo(context.today.toString()) < 0))
          continue;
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
    Map<String, Integer> placedIn = new HashMap<>();
    for (JsonNode term : terms)
      for (JsonNode id : term.path("courses")) placedIn.putIfAbsent(id.asText(), term.path("semester").asInt());
    ArrayNode restrictedCourses = M.createArrayNode();
    for (JsonNode c : candidates) {
      String id = t(c, "id");
      if (!restricted(c) || (done.contains(id) && !placedIn.containsKey(id))) continue;
      ObjectNode item = restrictedCourses.addObject().put("course", id);
      if (placedIn.containsKey(id)) item.put("semester", placedIn.get(id));
      else item.putNull("semester");
      item.put("placed", placedIn.containsKey(id));
      item.put("text", placedIn.containsKey(id) ? RESTRICTED_PLACED : RESTRICTED_EXCLUDED);
    }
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
    out.set("restricted", restrictedCourses);
    out.set("shortfalls", shortfalls);
    out.set("allocation", allocation);
    return out;
  }
}
