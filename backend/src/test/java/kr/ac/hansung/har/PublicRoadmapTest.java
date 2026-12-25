package kr.ac.hansung.har;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.*;
import java.nio.file.*;
import java.util.UUID;
import kr.ac.hansung.har.catalog.CatalogService;
import kr.ac.hansung.har.roadmap.PublicRoadmapService;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class PublicRoadmapTest {
  static final Path directory;
  static { try { directory=Files.createTempDirectory("har-public-test-"); } catch(Exception e) { throw new RuntimeException(e); } }
  static final Path store=directory.resolve("public-roadmaps.json");
  @DynamicPropertySource static void config(DynamicPropertyRegistry r) { r.add("har.public-roadmaps-path",()->store.toString()); }
  @Autowired MockMvc mvc;
  @Autowired ObjectMapper mapper;
  @Autowired CatalogService catalog;
  @Test void onlyDepartmentCanPublishSingleMajor() throws Exception {
    postBody("/api/v1/public-roadmaps", body("ai").put("secondary","ai"), 200);
    postBody("/api/v1/public-roadmaps", body().put("secondary","web"), 422);
  }
  ObjectNode body() { return body("web"); }
  ObjectNode body(String primary) {
    ObjectNode b=mapper.createObjectNode().put("id",UUID.randomUUID().toString()).put("manageToken",UUID.randomUUID().toString()+UUID.randomUUID())
      .put("title","합성 공개 검증").put("summary","테스트 전용 자료").put("job","frontend").put("primary",primary).put("secondary","mobile").put("creditLimit",18);
    ArrayNode terms=b.putArray("terms");
    for(JsonNode c:catalog.snapshot().path("courses")) {
      boolean matches=false; for(JsonNode u:c.path("units")) if(u.asText().equals(primary)) matches=true;
      if(matches) { terms.addObject().put("semester",1).putArray("courses").add(c.path("id").asText()); break; }
    }
    b.putArray("activities").addObject().put("semester",2).put("type","교외").put("name","합성 프로젝트");
    return b;
  }
  String postBody(String path,JsonNode b,int status) throws Exception {
    return mvc.perform(post(path).contentType(MediaType.APPLICATION_JSON).content(b.toString())).andExpect(status().is(status)).andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
  }
  @Test void publishIsDurableAndDoesNotRevealOwnership() throws Exception {
    ObjectNode b=body();String response=postBody("/api/v1/public-roadmaps",b,200);
    assertFalse(response.contains("manageToken"));assertFalse(response.contains("tokenHash"));assertFalse(response.contains(b.path("manageToken").asText()));
    String all=mvc.perform(get("/api/v1/public-roadmaps")).andExpect(status().isOk()).andExpect(jsonPath("$.data.scope").value("local-server")).andReturn().getResponse().getContentAsString();
    assertTrue(all.contains(b.path("id").asText()));assertFalse(all.contains("tokenHash"));
    PublicRoadmapService reloaded=new PublicRoadmapService(mapper,catalog,store.toString());
    assertTrue(reloaded.list().path("items").toString().contains(b.path("id").asText()));
    assertFalse(Files.readString(store).contains(b.path("manageToken").asText()));
    postBody("/api/v1/public-roadmaps",b,200);
  }
  @Test void ownershipControlsWithdrawalAndRepublication() throws Exception {
    ObjectNode b=body();postBody("/api/v1/public-roadmaps",b,200);String id=b.path("id").asText();
    postBody("/api/v1/public-roadmaps/"+id+"/withdraw",mapper.createObjectNode().put("manageToken","wrong"),403);
    ObjectNode owner=mapper.createObjectNode().put("manageToken",b.path("manageToken").asText());
    postBody("/api/v1/public-roadmaps/"+id+"/withdraw",owner,200);
    String listed=mvc.perform(get("/api/v1/public-roadmaps")).andReturn().getResponse().getContentAsString();assertFalse(listed.contains(id));
    postBody("/api/v1/public-roadmaps",b,200);
    listed=mvc.perform(get("/api/v1/public-roadmaps")).andReturn().getResponse().getContentAsString();assertTrue(listed.contains(id));
    b.put("manageToken",UUID.randomUUID().toString()+UUID.randomUUID());postBody("/api/v1/public-roadmaps",b,409);
  }
  @Test void personalRecordsUnknownCoursesAndDuplicateSemestersAreRejected() throws Exception {
    ObjectNode b=body();b.putArray("records");postBody("/api/v1/public-roadmaps",b,422);
    b=body();((ArrayNode)b.path("terms").get(0).path("courses")).add("school-private-1");postBody("/api/v1/public-roadmaps",b,422);
    b=body();((ArrayNode)b.path("terms")).add(b.path("terms").get(0).deepCopy());postBody("/api/v1/public-roadmaps",b,422);
    b=body();((ObjectNode)b.path("activities").get(0)).put("evidenceUrl","https://example.com/private");postBody("/api/v1/public-roadmaps",b,422);
  }
  @Test void hostileOriginCannotPublish() throws Exception {
    mvc.perform(post("/api/v1/public-roadmaps").header("Origin","https://example.com").contentType(MediaType.APPLICATION_JSON).content(body().toString())).andExpect(status().isForbidden());
  }
  @AfterAll static void cleanup() throws Exception { Files.deleteIfExists(store);Files.deleteIfExists(directory); }
}
