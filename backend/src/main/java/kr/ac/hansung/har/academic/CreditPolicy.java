package kr.ac.hansung.har.academic;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.Map;
import kr.ac.hansung.har.advisor.AdvisorContext;

/** Regular undergraduate semesters. 학칙 제33조, 수강신청에 관한 세칙 제5조. */
public final class CreditPolicy {
  private CreditPolicy() {}

  public record Summary(int registeredCredits, int gradedCredits, double gradePoints,
      Double gpa, boolean hasF) {}
  public record Evaluation(int semester, Summary previous, Limit limit) {}

  public static Evaluation evaluate(JsonNode state, Map<String, JsonNode> courses) {
    int year = state.path("entryYear").asInt(2025);
    int semester = state.required("semester").asInt();
    int registered = 0, graded = 0;
    double points = 0;
    boolean hasF = false;
    for (var row : state.required("records")) {
      if (row.required("semester").asInt() != semester - 1) continue;
      double credits = courses.get(row.required("course").asText()).required("credits").asDouble();
      AdvisorContext.require(credits == Math.rint(credits));
      registered += (int) credits;
      String grade = row.required("grade").asText();
      if ("P".equals(grade) || "NP".equals(grade)) continue;
      hasF |= "F".equals(grade);
      graded += (int) credits;
      points += credits * AdvisorContext.grade(grade);
    }
    AdvisorContext.require(registered <= (year <= 2015 ? 23 : 21));
    Double gpa = graded == 0 ? null : points / graded;
    Summary summary = new Summary(registered, graded, points, gpa, hasF);
    // No grade is not a zero GPA. Do not infer carry-over from missing history.
    Limit limit = calculate(year, gpa == null ? null :
        new Previous(registered, gpa, hasF, false, false, false, false));
    if (gpa == null && registered > 0) {
      int carry = Math.clamp(limit.base() - registered, 0, 3);
      if (carry > 0) limit = new Limit(6, limit.base(), limit.base()+carry, 0, carry, "학점이월");
    }
    return new Evaluation(semester, summary, limit);
  }

  public record Previous(int registeredCredits, double gpa, boolean hasF,
      boolean warningCleared, boolean combinedDegree, boolean separateCredits,
      boolean carryExpired) {
    public Previous {
      if (registeredCredits < 0 || registeredCredits > 23 ||
          !Double.isFinite(gpa) || gpa < 0 || gpa > 4.5)
        throw new IllegalArgumentException("직전 학기 신청 학점과 평점을 확인해 주세요.");
    }
  }

  public record Limit(int minimum, int base, int maximum, int bonus, int carry, String reason) {}

  public static Limit calculate(int admissionYear, Previous previous) {
    if (admissionYear <= 0) throw new IllegalArgumentException("입학 연도를 확인해 주세요.");
    int base = admissionYear <= 2015 ? 20 : 18;
    if (previous == null) return new Limit(6, base, base, 0, 0, "기본 상한");
    if (previous.gpa() < 1.75) {
      return previous.warningCleared()
          ? new Limit(6, base, base, 0, 0, "학사경고 제한 해제")
          : new Limit(6, base, 15, 0, 0, "학사경고");
    }
    if (previous.registeredCredits() >= 15 && previous.gpa() >= 4 && !previous.hasF())
      return new Limit(6, base, base + 3, 3, 0, "성적우수");
    // Only unused base credits carry once. Never add a previous bonus or carry again.
    int carry = previous.combinedDegree() || previous.separateCredits() || previous.carryExpired()
        ? 0 : Math.clamp(base - previous.registeredCredits(), 0, 3);
    return new Limit(6, base, base + carry, 0, carry, carry > 0 ? "학점이월" : "일반");
  }
}
