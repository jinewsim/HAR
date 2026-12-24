package kr.ac.hansung.har.analysis;

import static kr.ac.hansung.har.advisor.AdvisorContext.*;
import kr.ac.hansung.har.advisor.AdvisorContext;
import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.*;
import java.time.*;
import java.util.*;

public final class LearningAnalysis {
  private static final ObjectMapper M = new ObjectMapper();
  private final JsonNode data, state;
  private final Map<String, JsonNode> courses;

  public LearningAnalysis(AdvisorContext context) {
    this.data = context.data;
    this.state = context.state;
    this.courses = context.courses;
  }

  public ObjectNode analysis() {
    return analyze(state);
  }

  private ObjectNode experience(Set<String> completed) {
    ObjectNode result = M.createObjectNode();
    ObjectNode primary = result.putObject("primary");
    ObjectNode secondary = result.putObject("secondary");
    ArrayNode held = result.putArray("held");
    for (String id : completed) {
      JsonNode areas = data.path("courseAreas").path(id);
      if (areas.isEmpty()) {
        held.add(id);
        continue;
      }
      primary.withArrayProperty(areas.get(0).asText()).add(id);
      for (int i = 1; i < areas.size(); i++) {
        secondary.withArrayProperty(areas.get(i).asText()).add(id);
      }
    }
    return result;
  }

  private ObjectNode analyze(JsonNode state) {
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
      // Activity hours belong to replay only. Job scores use coursework.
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
            Map.entry("experience", experience(completed)),
            Map.entry("tracks", tracks),
            Map.entry("totalHours", totalHours)));
  }

  public ObjectNode projection(JsonNode plan) {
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
    return analyze(copy);
  }
}
