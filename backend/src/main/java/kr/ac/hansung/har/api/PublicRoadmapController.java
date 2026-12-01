package kr.ac.hansung.har.api;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.Map;
import kr.ac.hansung.har.roadmap.PublicRoadmapService;
import org.springframework.web.bind.annotation.*;
@RestController
@RequestMapping("/api/v1/public-roadmaps")
public class PublicRoadmapController {
  private final PublicRoadmapService service;
  public PublicRoadmapController(PublicRoadmapService service) { this.service=service; }
  private Object ok(Object data) { return Map.of("data",data,"meta",Map.of("apiVersion","1.0","basis","HAR local public roadmap prototype")); }
  @GetMapping public Object list() { return ok(service.list()); }
  @PostMapping(consumes="application/json") public Object publish(@RequestBody JsonNode body) { return ok(service.publish(body)); }
  @PostMapping(value="/{id}/withdraw",consumes="application/json") public Object withdraw(@PathVariable String id,@RequestBody JsonNode body) { return ok(service.withdraw(id,body)); }
}
