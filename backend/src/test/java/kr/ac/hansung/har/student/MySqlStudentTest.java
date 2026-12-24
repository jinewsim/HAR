package kr.ac.hansung.har.student;

import static org.junit.jupiter.api.Assertions.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.UUID;
import kr.ac.hansung.har.api.ApiException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

class MySqlStudentTest {
  static ObjectNode verifyStudents(StudentDatabase db, java.sql.Connection c)
      throws java.sql.SQLException, java.io.IOException {
    // Migration may precede the first server startup that seeds the additional students.
    for (var id : DemoStudentStore.IDS) {
      var student = db.find(c, id);
      if (DemoStudentStore.LEGACY_IDS.contains(id)) assertNotNull(student, id);
      if (student != null) assertTrue(student.state().path("semester").isIntegralNumber(), id);
    }
    return db.find(c, "it").state();
  }

  @Test
  @EnabledIfEnvironmentVariable(named = "HAR_VERIFY_MYSQL", matches = "true")
  void verifyImportedRecordsAndRollBackTestWrites() {
    try (var pool = StudentDatabaseConfig.connect(System.getenv("HAR_DB_PASSWORD"))) {
      var db = new StudentDatabase(new ObjectMapper(), pool);
      String key = "test-" + UUID.randomUUID().toString().substring(0, 16);
      db.transaction(c -> {
        try {
          var state = verifyStudents(db, c);
          db.insert(c, key, state, 0);
          ((ObjectNode) state.at("/records/0")).put("grade", "C+");
          ((ObjectNode) state.at("/pointEntries/0")).put("points", 101);
          db.replace(c, key, state, 0);
          assertEquals(new StudentDatabase.Snapshot(state, 1), db.find(c, key));
          assertEquals(409, assertThrows(ApiException.class, () -> db.replace(c, key, state, 0)).status);
        } finally {
          c.rollback();
        }
        return null;
      });
      assertNull(db.transaction(c -> db.find(c, key)));
    }
  }
}
