package kr.ac.hansung.har.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.springframework.context.annotation.Profile;
import org.springframework.core.io.ClassPathResource;
import org.springframework.web.bind.annotation.*;

@RestController
@Profile("student-demo")
final class DemoDocsController {
  private final ObjectNode spec;
  DemoDocsController(OpenApiController base, ObjectMapper mapper) throws IOException {
    spec = base.specification().deepCopy();
    spec.withObject("/info").put("description",
        "로컬 시연용 API입니다. 학생 로그인 후 같은 브라우저에서 본인의 기록만 조회·저장할 수 있습니다. 계산 API는 비저장입니다.");
    spec.putArray("servers").addObject().put("url","/");
    spec.putArray("tags").addObject().put("name","인증");
    spec.withArray("tags").addObject().put("name","학생 기록");
    var extra = mapper.readTree(resource("student-api.json"));
    spec.withObject("/paths").setAll((ObjectNode)extra.required("paths"));
    spec.withObject("/components/schemas").setAll((ObjectNode)extra.required("schemas"));
    spec.withObject("/components/securitySchemes").putObject("studentCookie")
        .put("type","apiKey").put("in","cookie").put("name","HARSESSION")
        .put("description","로그인 시 브라우저가 자동으로 관리합니다.");
  }

  private static String resource(String file) throws IOException {
    return new ClassPathResource("student-demo/" + file).getContentAsString(StandardCharsets.UTF_8);
  }

  @GetMapping("/v3/api-docs")
  ObjectNode openapi() { return spec; }

  @GetMapping(value={"/swagger-ui.html","/swagger-ui/index.html"}, produces="text/html")
  String swagger() throws IOException { return resource("swagger.html"); }

  @GetMapping(value="/erd", produces="text/html")
  String erd() throws IOException { return resource("erd.html"); }

  @GetMapping(value="/login", produces="text/html")
  String login() throws IOException { return resource("login.html"); }
}
