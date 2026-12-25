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
 @Test void singleMajorCountsOnce() throws Exception {
  for (String id : new String[]{"ai","orientalart"}) {
   ObjectNode s=state().put("semester",8).put("entryYear",2024);
   String course=id.equals("ai") ? "hsu-Y030002" : "hsu-CTH0013";
   s.putArray("records").addObject().put("id","passed").put("course",course).put("unit",id)
       .put("grade","A").put("semester",1).put("hours",42);
   ((ObjectNode)s.get("enrollment")).put("primary",id).put("secondary",id);
   JsonNode result=advice(s), graduation=result.required("graduation"), plan=result.required("roadmap");
   assertEquals(1, graduation.required("major").size());
   JsonNode major=graduation.at("/major/0");
   assertEquals(3,major.required("total").asInt());
   if (id.equals("ai")) assertEquals(3,major.required("elective").asInt());
   assertEquals(78,major.required("goal").asInt());
   assertEquals(id,major.required("unit").asText());
   assertEquals(id,plan.required("primary").asText());
   assertEquals(id,plan.required("secondary").asText());
   assertEquals(1,plan.required("shortfalls").size());
   assertEquals(78,major.required("total").asInt()+plan.required("totalCredits").asInt()+plan.at("/shortfalls/0/credits").asInt());
   var audit=kr.ac.hansung.har.academic.GeneralEducation.audit(s,graduation,mapper.createObjectNode(),18);
   assertEquals(1,audit.required("majors").size());
   var row=audit.at("/majors/0");
   assertEquals(78-major.required("total").asDouble(),row.required("gap").asDouble());
   for (String key : new String[]{"basicGap","requiredGap","electiveGap"}) assertFalse(row.has(key));
   s.remove("enrollment");
   s.put("track",id).put("secondaryTrack",id);
   assertEquals(id,advice(s).at("/roadmap/secondary").asText());
  }
 }
 @Test void importedCourseCannotEarnMajorCredits() throws Exception {
  var s=state().put("semester",8);
  ((ObjectNode)s.get("enrollment")).put("primary","ai").put("secondary","ai");
  s.putArray("records");
  var baseline=advice(s);
  s.putArray("schoolCourses").addObject().put("id","school-a1").put("code","")
      .put("name","학교 이력 과목").put("credits",3).put("source","https://info.hansung.ac.kr/");
  s.withArray("records").addObject().put("id","passed").put("course","school-a1").put("unit","ai")
      .put("grade","A").put("semester",1).put("hours",42).put("category","전선");
  var result=advice(s);
  assertEquals(0,result.at("/graduation/major/0").required("total").asInt());
  assertEquals(baseline.at("/roadmap/shortfalls"),result.at("/roadmap/shortfalls"));
 }
 @Test void duplicateTracksAndMalformedRolesAreRejected() throws Exception {
  String legacy=catalog().required("tracks").properties().stream()
      .filter(e -> e.getValue().path("legacy").asBoolean()).findFirst().orElseThrow().getKey();
  for (String id : new String[]{"web",legacy}) {
   var s=state();
   ((ObjectNode)s.get("enrollment")).put("primary",id).put("secondary",id);
   assertEquals(422,assertThrows(kr.ac.hansung.har.api.ApiException.class,()->advice(s)).status);
  }
  var s=state().put("roleId","ais");
  advice(s);
  for (var bad : mapper.createArrayNode().addNull().add("").add("Bad Id").add(123).add("a".repeat(65))) {
   s.set("roleId",bad);
   assertEquals(422,assertThrows(kr.ac.hansung.har.api.ApiException.class,()->advice(s)).status);
  }
 }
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
