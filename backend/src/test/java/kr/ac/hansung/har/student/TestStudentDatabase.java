package kr.ac.hansung.har.student;

import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import org.h2.jdbcx.JdbcDataSource;
import org.h2.tools.RunScript;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;

@TestConfiguration(proxyBeanMethods = false)
class TestStudentDatabase {
  @Bean
  JdbcDataSource testSource(@Value("${har.demo.directory}") String directory) throws Exception {
    return open(Path.of(directory));
  }

  static JdbcDataSource open(Path dir) throws Exception {
    var ds = new JdbcDataSource();
    // File tests repeatedly close the last connection. Flush commits synchronously and skip close-time compaction.
    ds.setURL("jdbc:h2:file:" + dir.resolve("test-students").toAbsolutePath() + ";MODE=MySQL;DB_CLOSE_ON_EXIT=FALSE;WRITE_DELAY=0;MAX_COMPACT_TIME=0");
    ds.setUser("sa");
    try (var c = ds.getConnection();
         var sql = new InputStreamReader(TestStudentDatabase.class.getResourceAsStream("/student-demo/schema.sql"),
             StandardCharsets.UTF_8)) {
      RunScript.execute(c, sql);
    }
    return ds;
  }
}
