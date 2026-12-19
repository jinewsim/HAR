package kr.ac.hansung.har.api;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.Map;
import jakarta.servlet.http.HttpServletRequest;
import kr.ac.hansung.har.auth.StudentAuth;
import kr.ac.hansung.har.roadmap.PublicRoadmapService;
import org.springframework.web.bind.annotation.*;
@RestController
@RequestMapping("/api/v1/public-roadmaps")
public class PublicRoadmapController {
  private final PublicRoadmapService service;
  public PublicRoadmapController(PublicRoadmapService service) { this.service=service; }
  private Object ok(Object data) { return Map.of("data",data,"meta",Map.of("apiVersion","1.0","basis","HAR local public roadmap prototype")); }
  private String owner(HttpServletRequest req) {
    return service.requiresLogin() ? StudentAuth.require(req, null) : null;
  }
  @GetMapping public Object list() { return ok(service.list()); }
  @PostMapping(consumes="application/json") public Object publish(@RequestBody JsonNode body, HttpServletRequest req) { return ok(service.publish(body, owner(req))); }
  @PostMapping(value="/{id}/withdraw",consumes="application/json") public Object withdraw(@PathVariable String id,@RequestBody JsonNode body, HttpServletRequest req) { return ok(service.withdraw(id,body, owner(req))); }
}
