package kr.ac.hansung.har.api;

import com.fasterxml.jackson.databind.*;
import java.nio.file.*;
import java.util.*;
import kr.ac.hansung.har.advisor.AdvisorService;
import kr.ac.hansung.har.catalog.CatalogService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
public class AdvisorController {
  private final CatalogService catalog;
  private final AdvisorService advisor;

  public AdvisorController(CatalogService catalog, AdvisorService advisor) {
    this.catalog = catalog;
    this.advisor = advisor;
  }

  private Map<String, Object> ok(Object data) {
    return Map.of(
        "data", data, "meta", Map.of("apiVersion", "1.1", "basis", "HAR rule-based prototype"));
  }

  @GetMapping("/health")
  public Object health() {
    return ok(
        Map.of(
            "service",
            "har-backend",
            "status",
            "ok",
            "storage",
            "browser-local",
            "schoolApiConnected",
            false,
            "aiApiConnected",
            false));
  }

  @GetMapping("/catalog")
  public Object metadata() {
    return ok(catalog.metadata());
  }

  @GetMapping("/tracks")
  public Object tracks(
      @RequestParam(defaultValue = "") String q,
      @RequestParam(defaultValue = "") String college,
      @RequestParam(defaultValue = "") String kind,
      @RequestParam(defaultValue = "1") int page,
      @RequestParam(defaultValue = "50") int pageSize) {
    return ok(catalog.tracks(q, college, kind, page, pageSize));
  }

  @GetMapping("/tracks/{id}")
  public Object track(@PathVariable String id) {
    return ok(catalog.track(id));
  }

  @GetMapping("/courses")
  public Object courses(
      @RequestParam(defaultValue = "") String track,
      @RequestParam(defaultValue = "") String q,
      @RequestParam(defaultValue = "1") int page,
      @RequestParam(defaultValue = "50") int pageSize) {
    return ok(catalog.courses(track, q, page, pageSize));
  }

  @GetMapping("/programs")
  public Object programs() {
    return ok(catalog.programs());
  }

  @PostMapping(value = "/analysis", consumes = "application/json")
  public Object analysis(@RequestBody JsonNode body) {
    return ok(advisor.compute("analysis", body));
  }

  @PostMapping(value = "/roadmaps", consumes = "application/json")
  public Object roadmap(@RequestBody JsonNode body) {
    return ok(advisor.compute("roadmap", body));
  }

  @PostMapping(value = "/graduation", consumes = "application/json")
  public Object graduation(@RequestBody JsonNode body) {
    return ok(advisor.compute("graduation", body));
  }

  @PostMapping(value = "/advice", consumes = "application/json")
  public Object advice(@RequestBody JsonNode body) {
    return ok(advisor.compute("advice", body));
  }

  @PostMapping(value = "/imports/preview", consumes = "application/json")
  public Object preview(@RequestBody JsonNode body) {
    return ok(advisor.compute("import-preview", body));
  }
}
