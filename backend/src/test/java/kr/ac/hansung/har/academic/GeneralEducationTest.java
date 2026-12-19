package kr.ac.hansung.har.academic;

import static org.junit.jupiter.api.Assertions.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import kr.ac.hansung.har.api.ApiException;
import org.junit.jupiter.api.Test;

class GeneralEducationTest {
  private final ObjectMapper mapper = new ObjectMapper();
  private final ObjectNode state = mapper.createObjectNode().put("entryYear", 2025).put("entryType", "freshman");
  private final ObjectNode evidence = mapper.createObjectNode();
  private final ObjectNode general = state.putObject("generalBreakdown");
  private final ObjectNode graduation = mapper.createObjectNode();

  private ObjectNode report() {
    graduation.putArray("major");
    graduation.putArray("requirements").addObject().put("target", 130).put("value", 42);
    graduation.set("general", general);
    return GeneralEducation.audit(state, graduation, evidence, 18);
  }

  @Test void boundariesAndSeparateDegreeGap() {
    int[][] expected = {{2005,19,8},{2006,24,12},{2010,22,10},{2016,24,12},
        {2017,22,16},{2019,28,8},{2023,28,8},{2024,31,13},{2026,31,13}};
    for (var row : expected) {
      state.put("entryYear", row[0]);
      var r = report();
      assertEquals(row[1], r.required("target").asInt());
      assertEquals(row[2], r.required("required").asInt());
      assertEquals(88, r.required("degreeGap").asInt());
    }
    state.put("entryYear", 2027);
    assertFalse(report().required("supported").asBoolean());
    state.put("entryYear", 2025).put("entryType", "transfer");
    assertFalse(report().required("supported").asBoolean());
  }

  @Test void repeatingAnAreaDoesNotMeetTheBreadthRequirement() {
    general.put("required", 13).put("elective", 15).put("free", 3);
    evidence.putArray("passed").add("write").add("read").add("speak").add("ai").add("imagine");
    evidence.putArray("byArea").add(9).add(3).add(3).add(0).add(0);
    var r = report();
    assertEquals(0, r.required("totalGap").asInt());
    assertEquals(1, r.required("areaGap").asInt());
    assertEquals(3, r.required("reserved").asInt());
    evidence.putArray("byArea").add(6).add(3).add(3).add(3).add(0);
    assertEquals(0, report().required("reserved").asInt());
    evidence.putArray("byArea").add(6).add(3).add(3).add(3).add(3);
    assertThrows(ApiException.class, this::report);
  }

  @Test void waiverDoesNotGrantCreditsAndSpecialTrackReplacesOneCourse() {
    general.put("required", 9).put("elective", 15).put("free", 3);
    evidence.putArray("passed").add("write").add("ai").add("imagine");
    evidence.put("englishExempt", true);
    assertEquals(0, report().required("missing").size());
    assertEquals(4, report().required("minimumGap").asInt());
    state.put("homeUnit", "상상력인재학부");
    assertEquals("AI+X 전공탐색", report().at("/missing/0").asText());
    state.put("homeUnit", "글로벌인재학부");
    assertEquals(3, report().required("areaTarget").asInt());
    assertEquals(5, report().required("missing").size());
  }

  @Test void missingEvidenceDoesNotInventCourseCompletions() {
    state.put("entryYear", 2022);
    general.put("required", 8).put("elective", 9).put("areas", 3).put("free", 11);
    assertFalse(report().required("courseEvidence").asBoolean());
    evidence.putArray("passed").add("speaking").add("read").add("speak").add("code");
    assertTrue(report().required("missing").isEmpty());
    assertEquals(0, report().required("minimumGap").asInt());
    evidence.withArray("passed").add("read");
    assertThrows(ApiException.class, this::report);
  }
}
