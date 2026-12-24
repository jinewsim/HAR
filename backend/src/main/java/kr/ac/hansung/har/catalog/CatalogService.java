package kr.ac.hansung.har.catalog;

import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.*;
import java.nio.file.*;
import java.util.*;
import kr.ac.hansung.har.api.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class CatalogService {
  private final JsonNode catalog;

  public CatalogService(ObjectMapper mapper, @Value("${har.catalog-path}") String path)
      throws Exception {
    catalog =
        mapper.readTree(
            new org.springframework.core.io.DefaultResourceLoader()
                .getResource(path)
                .getInputStream());
  }

  public JsonNode snapshot() {
    return catalog;
  }

  public JsonNode metadata() {
    ObjectNode result = JsonNodeFactory.instance.objectNode();
    for (String field :
        List.of("meta", "catalog", "colleges", "faculties", "skills", "fields", "jobs"))
      result.set(field, catalog.get(field));
    ObjectNode counts = result.putObject("counts");
    counts.put("units", catalog.path("tracks").size());
    counts.put("courses", catalog.path("courses").size());
    counts.put("programs", catalog.path("programs").size());
    return result;
  }

  public JsonNode track(String id) {
    if (!catalog.path("tracks").has(id))
      throw new ApiException(404, "TRACK_NOT_FOUND", "트랙을 찾지 못했습니다.");
    ObjectNode result = catalog.path("tracks").path(id).deepCopy();
    result.put("id", id);
    return result;
  }

  public Map<String, Object> tracks(String q, String college, String kind, int page, int size) {
    List<JsonNode> rows = new ArrayList<>();
    catalog
        .path("tracks")
        .fields()
        .forEachRemaining(
            e -> {
              JsonNode t = e.getValue();
              if ((college.isEmpty() || t.path("college").asText().equals(college))
                  && (kind.isEmpty() || t.path("kind").asText().equals(kind))
                  && (t.path("name").asText()
                          + " "
                          + t.path("faculty").asText()
                          + " "
                          + t.path("keywords").asText())
                      .toLowerCase(Locale.ROOT)
                      .contains(q.toLowerCase(Locale.ROOT))) {
                ObjectNode row = JsonNodeFactory.instance.objectNode().put("id", e.getKey());
                for (String f :
                    List.of(
                        "name",
                        "college",
                        "faculty",
                        "kind",
                        "legacy",
                        "secondOnly",
                        "special",
                        "keywords")) if (t.has(f)) row.set(f, t.get(f));
                rows.add(row);
              }
            });
    return paginate(rows, page, size);
  }

  public Map<String, Object> courses(String track, String q, int page, int size) {
    if (!track.isEmpty()) track(track);
    List<JsonNode> rows = new ArrayList<>();
    for (JsonNode c : catalog.path("courses")) {
      boolean match = track.isEmpty();
      for (JsonNode u : c.path("units")) if (u.asText().equals(track)) match = true;
      if (match
          && (c.path("name").asText() + " " + c.path("code").asText())
              .toLowerCase(Locale.ROOT)
              .contains(q.toLowerCase(Locale.ROOT))) rows.add(c);
    }
    return paginate(rows, page, size);
  }

  public JsonNode programs() {
    return catalog.path("programs");
  }

  public static Map<String, Object> paginate(List<JsonNode> rows, int page, int size) {
    if (page < 1 || size < 1 || size > 100)
      throw new ApiException(400, "INVALID_PAGINATION", "page는 1 이상, pageSize는 1~100입니다.");
    int start = (int) Math.min((long) (page - 1) * size, rows.size());
    return Map.of(
        "items",
        rows.subList(start, Math.min(start + size, rows.size())),
        "page",
        page,
        "pageSize",
        size,
        "total",
        rows.size());
  }
}
