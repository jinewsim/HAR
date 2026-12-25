package kr.ac.hansung.har.advisor;

import com.fasterxml.jackson.databind.JsonNode;
import kr.ac.hansung.har.api.ApiException;
import kr.ac.hansung.har.catalog.CatalogService;
import org.springframework.stereotype.Service;

@Service
public class AdvisorService {
  private final CatalogService catalog;

  public AdvisorService(CatalogService catalog) {
    this.catalog = catalog;
  }

  public JsonNode compute(String operation, JsonNode body) {
    if (body == null || !body.isObject() || !body.path("state").isObject())
      throw new ApiException(422, "INVALID_STATE", "state 객체가 필요합니다.");
    NativeAdvisorEngine engine = new NativeAdvisorEngine(catalog.snapshot(), body.path("state"));
    if (operation.equals("import-preview")) {
      SchoolImportPreview.check(!body.has("defaultTerm") || body.path("defaultTerm").isTextual());
      return SchoolImportPreview.prepare(
          body.path("capture"),
          body.path("state"),
          catalog.snapshot(),
          body.path("defaultTerm").asText(""));
    }
    return engine.compute(operation);
  }
}
