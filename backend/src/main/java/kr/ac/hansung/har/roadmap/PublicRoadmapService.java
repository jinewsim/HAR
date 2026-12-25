package kr.ac.hansung.har.roadmap;

import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.*;
import java.time.Instant;
import java.sql.*;
import java.io.IOException;
import javax.sql.DataSource;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.env.Environment;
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
  private final DataSource source;
  private final Map<String,ObjectNode> entries = new LinkedHashMap<>();
  private static final Set<String> TYPES = Set.of("비교과","교외","상담","기타");

  public PublicRoadmapService(ObjectMapper mapper, CatalogService catalog, String path) throws Exception {
    this(mapper, catalog, path, null);
  }

  @Autowired
  PublicRoadmapService(ObjectMapper mapper, CatalogService catalog, ObjectProvider<DataSource> sources, Environment env,
      @Value("${har.public-roadmaps-path:.local/public-roadmaps.json}") String path) throws Exception {
    this(mapper, catalog, path, env.matchesProfiles("student-demo") ? sources.getObject() : null);
  }

  public PublicRoadmapService(ObjectMapper mapper, CatalogService catalog, String path, DataSource source) throws Exception {
    this.source = source;
    this.mapper=mapper; this.catalog=catalog.snapshot(); this.path=Path.of(path).toAbsolutePath();
    if (source != null) {
      if (Files.exists(this.path)) transaction(c -> {
        migrate(c);
        return null;
      });
    } else if (Files.exists(this.path)) {
      JsonNode stored=mapper.readTree(Files.readString(this.path));
      if(!stored.isArray() || stored.size()>100) throw new IllegalStateException("Invalid public roadmap store");
      for(JsonNode row:stored) {
        if(!row.isObject() || !row.path("item").isObject() || !row.path("tokenHash").isTextual()) throw new IllegalStateException("Invalid public roadmap entry");
        entries.put(row.path("item").path("id").asText(),(ObjectNode)row);
      }
    }
  }

  @FunctionalInterface
  private interface Work<T> {
    T run(Connection c) throws SQLException, IOException;
  }

  private <T> T transaction(Work<T> work) {
    try (var c = source.getConnection()) {
      c.setAutoCommit(false);
      try {
        T result = work.run(c);
        c.commit();
        return result;
      } catch (SQLException | IOException | RuntimeException e) {
        c.rollback();
        throw e;
      }
    } catch (SQLIntegrityConstraintViolationException e) { throw conflict(); }
      catch (SQLException | IOException e) { throw unavailable(); }
  }

  private int count(Connection c) throws SQLException {
    try (var q = c.prepareStatement("SELECT COUNT(*) FROM public_roadmaps"); var rows = q.executeQuery()) {
      rows.next();
      return rows.getInt(1);
    }
  }

  private void insert(Connection c, ObjectNode item, String owner, String tokenHash, boolean withdrawn)
      throws SQLException {
    try (var q = c.prepareStatement("INSERT INTO public_roadmaps "
        + "(roadmap_id,owner_student_id,token_hash,withdrawn,created_at,item) VALUES (?,?,?,?,?,?)")) {
      q.setString(1, item.required("id").asText());
      q.setString(2, owner);
      q.setString(3, tokenHash);
      q.setBoolean(4, withdrawn);
      q.setString(5, item.required("created").asText());
      q.setString(6, item.toString());
      q.executeUpdate();
    }
  }

  private void migrate(Connection c) throws SQLException, IOException {
    if (count(c) != 0) return;
    JsonNode stored = mapper.readTree(Files.readString(path));
    if (!stored.isArray() || stored.size() > 100) throw new IOException("Invalid public roadmap store");
    for (var row : stored) {
      var original = row.path("item");
      String id = text(original, "id", 36, true);
      String created = text(original, "created", 64, true);
      String tokenHash = text(row, "tokenHash", 64, true);
      if (!UUID.fromString(id).toString().equals(id) || !tokenHash.matches("[a-f0-9]{64}")
          || (row.has("withdrawn") && !row.get("withdrawn").isBoolean())) throw new IOException("Invalid roadmap");
      Instant.parse(created);
      // Rebuild the public projection so private fields cannot be imported into the listing.
      var item = publicItem(original, id).put("created", created);
      insert(c, item, null, tokenHash, row.path("withdrawn").asBoolean(false));
    }
  }

  public synchronized ObjectNode list() {
    ObjectNode out=mapper.createObjectNode().put("scope","local-server");
    ArrayNode items=out.putArray("items");
    if (source != null) {
      try (var c = source.getConnection();
           var q = c.prepareStatement("SELECT item FROM public_roadmaps WHERE withdrawn=FALSE ORDER BY created_at DESC");
           var rows = q.executeQuery()) {
        while (rows.next()) items.add(mapper.readTree(rows.getString(1)));
        return out;
      } catch (SQLException | IOException e) { throw unavailable(); }
    }
    entries.values().stream().filter(row->!row.path("withdrawn").asBoolean(false))
      .map(row->row.path("item")).sorted(Comparator.comparing((JsonNode item)->item.path("created").asText()).reversed())
      .forEach(item->items.add(item.deepCopy()));
    return out;
  }
  public boolean requiresLogin() { return source != null; }

  public JsonNode publish(JsonNode input) { return publish(input, null); }

  public synchronized JsonNode publish(JsonNode input, String owner) {
    fields(input,Set.of("id","manageToken","title","summary","job","primary","secondary","creditLimit","terms","activities"));
    String id=text(input,"id",36,true), token=token(input,owner);
    try { if(!UUID.fromString(id).toString().equals(id)) invalid(); } catch(IllegalArgumentException e) { invalid(); }
    if (source != null) return saveDb(id, owner, token, input);
    validateToken(token);
    ObjectNode previous=entries.get(id);
    if(previous!=null) {
      if(!sameToken(token,previous.path("tokenHash").asText())) throw new ApiException(409,"PUBLIC_ID_CONFLICT","같은 ID의 공개 계획이 있습니다.");
      if(previous.path("withdrawn").asBoolean(false)) { previous.remove("withdrawn"); try { persist(); } catch(RuntimeException e) { previous.put("withdrawn",true); throw e; } }
      return previous.path("item").deepCopy();
    }
    if(entries.size()>=100) throw new ApiException(409,"PUBLIC_LIMIT","로컬 공개 로드맵은 최대 100개입니다.");
    ObjectNode item = publicItem(input, id);
    ObjectNode row=mapper.createObjectNode(); row.set("item",item); row.put("tokenHash",hash(token)); entries.put(id,row);
    try { persist(); } catch(RuntimeException e) { entries.remove(id); throw e; }
    return item.deepCopy();
  }

  private ObjectNode publicItem(JsonNode input, String id) {
    ObjectNode item=mapper.createObjectNode().put("id",id).put("title",text(input,"title",80,true))
      .put("summary",text(input,"summary",500,false)).put("job",text(input,"job",100,true))
      .put("primary",text(input,"primary",100,true)).put("secondary",text(input,"secondary",100,true));
    if(!catalog.path("jobs").has(item.path("job").asText()) || !catalog.path("tracks").has(item.path("primary").asText()) || !catalog.path("tracks").has(item.path("secondary").asText())) invalid();
    JsonNode track = catalog.path("tracks").path(item.path("primary").asText());
    if (item.path("primary").equals(item.path("secondary"))
        && (track.path("legacy").asBoolean() || !Set.of("학과", "전공").contains(track.path("kind").asText()))) invalid();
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
    return item;
  }

  private static void validateToken(String token) {
    if (token.length() < 64 || !token.matches("[a-zA-Z0-9-]+")) invalid();
  }

  private String token(JsonNode input, String owner) {
    if (source != null) {
      if (owner == null) throw new ApiException(401, "LOGIN_REQUIRED", "로그인이 필요합니다.");
      if (!input.has("manageToken")) return null;
    }
    return text(input,"manageToken",128,true);
  }

  private static ApiException unavailable() {
    return new ApiException(503, "PUBLIC_STORE_UNAVAILABLE", "공개 계획 저장소를 확인해 주세요.");
  }

  private static ApiException conflict() {
    return new ApiException(409, "PUBLIC_ID_CONFLICT", "같은 ID의 공개 계획이 있습니다.");
  }

  // Lock the row until an imported entry has been claimed and visibility updated.
  private JsonNode saveDb(String id, String owner, String token, JsonNode publication) {
    boolean withdraw = publication == null;
    return transaction(c -> {
      JsonNode previous = null;
      try (var q = c.prepareStatement("SELECT owner_student_id,token_hash,item FROM public_roadmaps WHERE roadmap_id=? FOR UPDATE")) {
        q.setString(1, id);
        try (var row = q.executeQuery()) {
          if (row.next()) {
            String current = row.getString(1);
            boolean tokenMatches = token != null && sameToken(token, row.getString(2));
            boolean allowed = current == null ? tokenMatches : owner.equals(current) && (token == null || tokenMatches);
            if (!allowed) {
              if (!withdraw) throw conflict();
              throw new ApiException(403,"PUBLIC_OWNER_DENIED","작성자만 공개를 철회할 수 있습니다.");
            }
            previous = mapper.readTree(row.getString(3));
          }
        }
      }
      if (previous != null) {
        try (var q = c.prepareStatement("UPDATE public_roadmaps SET withdrawn=?, owner_student_id=? WHERE roadmap_id=?")) {
          q.setBoolean(1, withdraw);
          q.setString(2, owner);
          q.setString(3, id);
          q.executeUpdate();
        }
        return previous;
      }
      if (withdraw) throw new ApiException(404,"PUBLIC_NOT_FOUND","공개 로드맵을 찾지 못했습니다.");
      if (token != null) validateToken(token);
      if (count(c) >= 100) throw new ApiException(409,"PUBLIC_LIMIT","로컬 공개 로드맵은 최대 100개입니다.");
      var item = publicItem(publication, id);
      insert(c, item, owner, hash(token == null ? UUID.randomUUID().toString() : token), false);
      return item;
    });
  }

  public Map<String,Boolean> withdraw(String id,JsonNode body) { return withdraw(id, body, null); }

  public synchronized Map<String,Boolean> withdraw(String id, JsonNode body, String owner) {
    fields(body,Set.of("manageToken"));
    String token = token(body, owner);
    if (source != null) {
      saveDb(id, owner, token, null);
      return Map.of("withdrawn", true);
    }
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
