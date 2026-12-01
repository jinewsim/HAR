package kr.ac.hansung.har.advisor;
import static org.junit.jupiter.api.Assertions.*;
import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.*;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
class EnrollmentContextTest {
 final ObjectMapper mapper=new ObjectMapper();
 JsonNode catalog() throws Exception {return mapper.readTree(getClass().getResourceAsStream("/catalog.json"));}
 ObjectNode state() throws Exception {
  ObjectNode s=(ObjectNode)mapper.readTree(getClass().getResourceAsStream("/engine-parity.json")).path("cases").get(0).path("state").deepCopy();
  s.put("semester",4).put("job","data").put("track","data").put("secondaryTrack","ai");
  s.putObject("enrollment").put("primary","web").put("secondary","mobile").put("source","manual").put("confirmedAt","2026-12-02T00:00:00.000Z");return s;
 }
 JsonNode advice(ObjectNode s) throws Exception {return new NativeAdvisorEngine(catalog(),s,LocalDate.of(2026,12,2)).compute("advice");}
 @Test void enrolledPairSurvivesCareerChanges() throws Exception {
  ObjectNode s=state();for(String job:new String[]{"data","ai","frontend","product"}){s.put("job",job);JsonNode a=advice(s);assertEquals("web",a.path("roadmap").path("primary").asText());assertEquals("mobile",a.path("roadmap").path("secondary").asText());}
 }
 @Test void comparisonNeverChangesGraduationBasis() throws Exception {
  ObjectNode s=state();s.put("trackScenario","compare");JsonNode a=advice(s);assertEquals("data",a.path("roadmap").path("primary").asText());assertEquals("web",a.path("graduation").path("major").get(0).path("unit").asText());assertEquals("mobile",a.path("graduation").path("major").get(1).path("unit").asText());
 }
 @Test void firstYearUsesExplorationAndInvalidEnrollmentIsRejected() throws Exception {
  ObjectNode s=state();s.put("semester",2);s.set("records",mapper.createArrayNode());assertEquals("data",advice(s).path("roadmap").path("primary").asText());
  ((ObjectNode)s.path("enrollment")).put("source","school-login");assertThrows(kr.ac.hansung.har.api.ApiException.class,()->advice(s));
 }

 @Test void automaticSecondTrackPrefersSameCollegeWithoutChangingExplicitChoices() throws Exception {
  JsonNode data=catalog();
  for(String primary:new String[]{"web","data","vr","ai","management","design"}) {
   ObjectNode s=state();s.remove("enrollment");s.put("track",primary).put("secondaryTrack","auto");JsonNode p=advice(s).path("roadmap");
   assertNotEquals(primary,p.path("secondary").asText());assertEquals(data.path("tracks").path(primary).path("college"),data.path("tracks").path(p.path("secondary").asText()).path("college"));
  }
  ObjectNode explicit=state();explicit.remove("enrollment");explicit.put("track","data").put("secondaryTrack","ai");assertEquals("ai",advice(explicit).path("roadmap").path("secondary").asText());
 }
}
