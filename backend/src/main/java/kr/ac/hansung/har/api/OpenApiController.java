package kr.ac.hansung.har.api;

import com.fasterxml.jackson.databind.*;
import java.nio.file.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.*;

@RestController
public class OpenApiController {
  private final JsonNode specification;

  public OpenApiController(ObjectMapper mapper, @Value("${har.openapi-path}") String path)
      throws Exception {
    specification =
        mapper.readTree(
            new org.springframework.core.io.DefaultResourceLoader()
                .getResource(path)
                .getInputStream());
  }

  @GetMapping("/api/openapi.json")
  public JsonNode specification() {
    return specification;
  }
}
