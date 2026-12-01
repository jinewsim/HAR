package kr.ac.hansung.har.roadmap;

import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.*;
import java.time.Instant;
import java.util.*;
import kr.ac.hansung.har.api.ApiException;
import kr.ac.hansung.har.catalog.CatalogService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class PublicRoadmapService {
  private final ObjectMapper mapper;
  private final JsonNode catalog;
  private final Path path;
  private final Map<String,ObjectNode> entries = new LinkedHashMap<>();
  private static final Set<String> TYPES = Set.of("비교과","교외","상담","기타");

  public PublicRoadmapService(ObjectMapper mapper, CatalogService catalog,
      @Value("${har.public-roadmaps-path:.local/public-roadmaps.json}") String path) throws Exception {
    this.mapper=mapper; this.catalog=catalog.snapshot(); this.path=Path.of(path).toAbsolutePath();
    if (Files.exists(this.path)) {
      JsonNode stored=mapper.readTree(Files.readString(this.path));
      if(!stored.isArray() || stored.size()>100) throw new IllegalStateException("Invalid public roadmap store");
      for(JsonNode row:stored) {
        if(!row.isObject() || !row.path("item").isObject() || !row.path("tokenHash").isTextual()) throw new IllegalStateException("Invalid public roadmap entry");
        entries.put(row.path("item").path("id").asText(),(ObjectNode)row);
      }
    }
  }
  public synchronized ObjectNode list() {
    ObjectNode out=mapper.createObjectNode().put("scope","local-server");
    ArrayNode items=out.putArray("items");
    entries.values().stream().filter(row->!row.path("withdrawn").asBoolean(false))
      .map(row->row.path("item")).sorted(Comparator.comparing((JsonNode item)->item.path("created").asText()).reversed())
      .forEach(item->items.add(item.deepCopy()));
    return out;
  }
  public synchronized JsonNode publish(JsonNode input) {
    fields(input,Set.of("id","manageToken","title","summary","job","primary","secondary","creditLimit","terms","activities"));
    String id=text(input,"id",36,true), token=text(input,"manageToken",128,true);
    try { if(!UUID.fromString(id).toString().equals(id)) invalid(); } catch(IllegalArgumentException e) { invalid(); }
    if(token.length()<64 || !token.matches("[a-zA-Z0-9-]+")) invalid();
    ObjectNode previous=entries.get(id);
    if(previous!=null) {
      if(!sameToken(token,previous.path("tokenHash").asText())) throw new ApiException(409,"PUBLIC_ID_CONFLICT","같은 ID의 공개 계획이 있습니다.");
      if(previous.path("withdrawn").asBoolean(false)) { previous.remove("withdrawn"); try { persist(); } catch(RuntimeException e) { previous.put("withdrawn",true); throw e; } }
      return previous.path("item").deepCopy();
    }
    if(entries.size()>=100) throw new ApiException(409,"PUBLIC_LIMIT","로컬 공개 로드맵은 최대 100개입니다.");
    ObjectNode item=mapper.createObjectNode().put("id",id).put("title",text(input,"title",80,true))
      .put("summary",text(input,"summary",500,false)).put("job",text(input,"job",100,true))
      .put("primary",text(input,"primary",100,true)).put("secondary",text(input,"secondary",100,true));
    if(!catalog.path("jobs").has(item.path("job").asText()) || !catalog.path("tracks").has(item.path("primary").asText()) || !catalog.path("tracks").has(item.path("secondary").asText()) || item.path("primary").equals(item.path("secondary"))) invalid();
    if(!input.path("creditLimit").isIntegralNumber() || !Set.of(6,9,12,15,18).contains(input.path("creditLimit").intValue())) invalid();
    item.set("creditLimit",input.get("creditLimit"));
    JsonNode terms=input.path("terms");
    if(!terms.isArray() || terms.isEmpty() || terms.size()>8) invalid();
    Set<Integer> seenSemesters=new HashSet<>(); Set<String> seenCourses=new HashSet<>();
    Map<String,JsonNode> courses=new HashMap<>();
    catalog.path("courses").forEach(c->courses.put(c.path("id").asText(),c));
    ArrayNode cleanTerms=item.putArray("terms");
    for(JsonNode term:terms) {
      fields(term,Set.of("semester","courses")); int semester=semester(term);
      if(!seenSemesters.add(semester) || !term.path("courses").isArray() || term.path("courses").size()>32) invalid();
      ArrayNode ids=mapper.createArrayNode(); int credits=0;
      for(JsonNode courseId:term.path("courses")) {
        if(!courseId.isTextual() || !courses.containsKey(courseId.asText()) || !seenCourses.add(courseId.asText())) invalid();
        JsonNode course=courses.get(courseId.asText()); boolean belongs=false;
        for(JsonNode unit:course.path("units")) if(unit.equals(item.path("primary")) || unit.equals(item.path("secondary"))) belongs=true;
        if(!belongs) invalid(); credits+=course.path("credits").asInt(); ids.add(courseId.asText());
      }
      if(credits>item.path("creditLimit").asInt()) invalid();
      cleanTerms.addObject().put("semester",semester).set("courses",ids);
    }
    JsonNode activities=input.path("activities"); if(!activities.isArray() || activities.size()>100) invalid();
    ArrayNode cleanActivities=item.putArray("activities");
    for(JsonNode a:activities) {
      fields(a,Set.of("name","type","semester"));
      String type=text(a,"type",10,true); if(!TYPES.contains(type)) invalid();
      cleanActivities.addObject().put("semester",semester(a)).put("type",type).put("name",text(a,"name",200,true));
    }
    item.put("source","student").put("created",Instant.now().toString());
    ObjectNode row=mapper.createObjectNode(); row.set("item",item); row.put("tokenHash",hash(token)); entries.put(id,row);
    try { persist(); } catch(RuntimeException e) { entries.remove(id); throw e; }
    return item.deepCopy();
  }
  public synchronized Map<String,Boolean> withdraw(String id,JsonNode body) {
    fields(body,Set.of("manageToken")); String token=text(body,"manageToken",128,true);
    ObjectNode row=entries.get(id); if(row==null) throw new ApiException(404,"PUBLIC_NOT_FOUND","공개 로드맵을 찾지 못했습니다.");
    if(!sameToken(token,row.path("tokenHash").asText())) throw new ApiException(403,"PUBLIC_OWNER_DENIED","작성한 브라우저의 관리 권한이 필요합니다.");
    boolean was=row.path("withdrawn").asBoolean(false); row.put("withdrawn",true);
    try { persist(); } catch(RuntimeException e) { row.put("withdrawn",was); throw e; }
    return Map.of("withdrawn",true);
  }
  private void persist() {
    Path temp=null;
    try {
      Files.createDirectories(path.getParent()); temp=Files.createTempFile(path.getParent(),"roadmaps-",".tmp");
      mapper.writerWithDefaultPrettyPrinter().writeValue(temp.toFile(),entries.values());
      try { Files.move(temp,path,StandardCopyOption.ATOMIC_MOVE,StandardCopyOption.REPLACE_EXISTING); }
      catch(AtomicMoveNotSupportedException e) { Files.move(temp,path,StandardCopyOption.REPLACE_EXISTING); }
    } catch(Exception e) { throw new ApiException(503,"PUBLIC_STORE_UNAVAILABLE","공개 계획 저장에 실패했습니다. 다시 시도해 주세요."); }
    finally { if(temp!=null) try { Files.deleteIfExists(temp); } catch(Exception ignored) {} }
  }
  private static void fields(JsonNode node,Set<String> allowed) {
    if(!node.isObject()) invalid(); node.fieldNames().forEachRemaining(key->{if(!allowed.contains(key)) invalid();});
  }
  private static String text(JsonNode node,String key,int max,boolean required) {
    JsonNode value=node.path(key); if(!value.isTextual() || value.asText().length()>max || (required && value.asText().isBlank())) invalid(); return value.asText().trim();
  }
  private static int semester(JsonNode node) { JsonNode n=node.path("semester"); if(!n.isIntegralNumber() || n.intValue()<1 || n.intValue()>8) invalid(); return n.intValue(); }
  private static String hash(String token) { try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8))); } catch(Exception e) { throw new IllegalStateException(e); } }
  private static boolean sameToken(String token,String expected) { return MessageDigest.isEqual(hash(token).getBytes(StandardCharsets.US_ASCII),expected.getBytes(StandardCharsets.US_ASCII)); }
  private static void invalid() { throw new ApiException(422,"INVALID_PUBLIC_ROADMAP","공개할 제목·직무·트랙·교과·활동을 확인해 주세요. 개인 기록은 공개 입력에 포함할 수 없습니다."); }
}
