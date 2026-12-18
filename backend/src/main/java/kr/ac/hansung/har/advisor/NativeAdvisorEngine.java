package kr.ac.hansung.har.advisor;

import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.*;
import java.time.*;
import kr.ac.hansung.har.api.ApiException;
import kr.ac.hansung.har.academic.AcademicProgress;
import kr.ac.hansung.har.analysis.LearningAnalysis;
import kr.ac.hansung.har.recommendation.RoadmapPlanner;

/** Wires the three domain services for a single validated student request. */
final class NativeAdvisorEngine {
  private final LearningAnalysis learning;
  private final RoadmapPlanner planner;
  private final AcademicProgress academic;

  NativeAdvisorEngine(JsonNode data, JsonNode state) {
    this(data, state, LocalDate.now(ZoneId.of("Asia/Seoul")));
  }

  NativeAdvisorEngine(JsonNode data, JsonNode state, LocalDate today) {
    AdvisorContext context = new AdvisorContext(data, state, today);
    learning = new LearningAnalysis(context);
    planner = new RoadmapPlanner(context);
    academic = new AcademicProgress(context);
  }

  JsonNode compute(String operation) {
    ObjectNode analysis = learning.analysis();
    if ("analysis".equals(operation)) return analysis;
    ObjectNode plan = planner.roadmap(analysis);
    return switch (operation) {
      case "roadmap" -> plan;
      case "graduation" -> academic.graduation(plan, analysis);
      case "advice" -> {
        ObjectNode out = analysis.objectNode();
        out.set("analysis", analysis);
        out.set("roadmap", plan);
        out.set("graduation", academic.graduation(plan, analysis));
        out.set("points", academic.points());
        out.set("pointPlan", academic.pointPlan(plan));
        out.set("projection", learning.projection(plan));
        yield out;
      }
      default -> throw new ApiException(404, "NOT_FOUND", "지원하지 않는 분석입니다.");
    };
  }
}
