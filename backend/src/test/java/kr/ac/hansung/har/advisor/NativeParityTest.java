package kr.ac.hansung.har.advisor;

import static org.junit.jupiter.api.Assertions.*;

import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.*;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

class NativeParityTest {
  final ObjectMapper mapper = new ObjectMapper();

  @Test
  void javaMatches43ExistingSyntheticCasesAcrossEveryCurrentTrack() throws Exception {
    JsonNode catalog = mapper.readTree(getClass().getResourceAsStream("/catalog.json"));
    JsonNode fixture = mapper.readTree(getClass().getResourceAsStream("/engine-parity.json"));
    assertEquals(43, fixture.path("cases").size());
    int i = 0;
    for (JsonNode sample : fixture.path("cases")) {
      ObjectNode actual =
          (ObjectNode)
              new NativeAdvisorEngine(
                      catalog, sample.path("state"), LocalDate.parse(fixture.path("date").asText()))
                  .compute("advice");
      for (String key : new String[] {"analysis", "projection"}) {
        ArrayNode tracks = mapper.createArrayNode();
        for (JsonNode t : actual.path(key).path("tracks"))
          tracks.add(
              mapper
                  .createObjectNode()
                  .put("id", t.path("id").asText())
                  .put("fit", t.path("fit").asInt())
                  .put("priority", t.path("priority").asDouble()));
        ((ObjectNode) actual.path(key)).set("tracks", tracks);
      }
      compare(sample.path("result"), actual, "case" + i++);
    }
  }

  static void compare(JsonNode expected, JsonNode actual, String path) {
    if (expected.isNumber()) {
      assertTrue(actual.isNumber(), path);
      assertEquals(expected.asDouble(), actual.asDouble(), 1e-8, path);
    } else if (expected.isArray()) {
      assertTrue(actual.isArray(), path);
      assertEquals(expected.size(), actual.size(), path);
      for (int i = 0; i < expected.size(); i++)
        compare(expected.get(i), actual.get(i), path + "[" + i + "]");
    } else if (expected.isObject()) {
      assertTrue(actual.isObject(), path);
      assertEquals(expected.size(), actual.size(), path);
      expected
          .fields()
          .forEachRemaining(
              e -> compare(e.getValue(), actual.path(e.getKey()), path + "." + e.getKey()));
    } else assertEquals(expected, actual, path);
  }
}
