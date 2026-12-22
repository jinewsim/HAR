package kr.ac.hansung.har.student;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.file.Path;
import java.sql.DriverManager;

/** Offline migration, deliberately excluded from the application jar. */
public final class MigrateStudentDatabase {
  public static void main(String[] args) throws Exception {
    var mapper = new ObjectMapper();
    var path = Path.of(".local/academic-demo-v1/students").toAbsolutePath();
    try (var source = DriverManager.getConnection("jdbc:h2:file:" + path + ";IFEXISTS=TRUE;ACCESS_MODE_DATA=r", "sa", "");
         var pool = StudentDatabaseConfig.connect(System.getenv("HAR_DB_PASSWORD"))) {
      var db = new StudentDatabase(mapper, pool);
      db.transaction(target -> {
        for (String id : DemoStudentStore.IDS) {
          var original = db.find(source, id);
          if (original == null && !DemoStudentStore.LEGACY_IDS.contains(id)) continue;
          if (original == null) throw new IllegalStateException("Missing H2 student " + id);
          if (db.find(target, id) == null)
            db.insert(target, id, original.state(), original.revision());
          if (!original.equals(db.find(target, id)))
            throw new IllegalStateException("Conflicting MySQL records for " + id + ". No overwrite.");
        }
        return null;
      });
      System.out.println("All H2 student states and revisions verified.");
    }
  }
}
