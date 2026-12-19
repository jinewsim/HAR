package kr.ac.hansung.har.student;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.io.IOException;
import javax.sql.DataSource;
import java.sql.*;
import java.util.*;
import kr.ac.hansung.har.api.ApiException;

/** One transaction per import or student edit. */
final class StudentDatabase {
  record Snapshot(ObjectNode state, long revision) {}
  private final ObjectMapper mapper;
  private final DataSource source;

  StudentDatabase(ObjectMapper mapper, DataSource source) {
    this.mapper = mapper;
    this.source = source;
  }

  interface Work<T> {
    T execute(Connection connection) throws SQLException, IOException;
  }

  <T> T transaction(Work<T> work) {
    try (var c = source.getConnection()) {
      c.setAutoCommit(false);
      try {
        T value = work.execute(c);
        c.commit();
        return value;
      } catch (SQLException | IOException | RuntimeException e) {
        c.rollback();
        throw e;
      }
    } catch (SQLException | IOException e) {
      throw new ApiException(503, "STUDENT_DB_ERROR", "학사 DB 경로와 저장 상태를 확인해 주세요.");
    }
  }

  static ObjectNode profile(JsonNode state) {
    ObjectNode copy = state.deepCopy();
    copy.remove(List.of("records", "pointEntries", "activities", "savedPlans"));
    return copy;
  }

  Snapshot find(Connection c, String id) throws SQLException, IOException {
    ObjectNode state;
    long revision;
    try (var q = c.prepareStatement("SELECT profile, revision FROM students WHERE student_id=?")) {
      q.setString(1, id);
      try (var r = q.executeQuery()) {
        if (!r.next()) return null;
        state = (ObjectNode) mapper.readTree(r.getString("profile"));
        revision = r.getLong("revision");
      }
    }
    var records = state.putArray("records");
    try (var q = c.prepareStatement("SELECT * FROM course_records WHERE student_id=? ORDER BY position_no")) {
      q.setString(1, id);
      try (var r = q.executeQuery()) {
        while (r.next()) {
          ObjectNode row = (ObjectNode) mapper.readTree(r.getString("details"));
          records.add(row.put("id", r.getString("record_id")).put("course", r.getString("course_id"))
              .put("grade", r.getString("grade")).put("semester", r.getInt("semester")));
        }
      }
    }
    var entries = state.putArray("pointEntries");
    try (var q = c.prepareStatement("SELECT * FROM point_entries WHERE student_id=? ORDER BY position_no")) {
      q.setString(1, id);
      try (var r = q.executeQuery()) {
        while (r.next()) {
          ObjectNode row = (ObjectNode) mapper.readTree(r.getString("details"));
          entries.add(row.put("id", r.getString("entry_id")).put("points", r.getInt("points"))
              .put("approved", r.getBoolean("approved")));
        }
      }
    }
    // Legacy profiles (including read-only H2 imports) still contain both arrays until first save.
    if (!state.has("activities"))
      readDetails(c, id, "SELECT details FROM activities WHERE student_id=? ORDER BY position_no", state.putArray("activities"));
    if (!state.has("savedPlans"))
      readDetails(c, id, "SELECT details FROM saved_roadmaps WHERE student_id=? ORDER BY position_no", state.putArray("savedPlans"));
    return new Snapshot(state, revision);
  }

  private void readDetails(Connection c, String id, String sql, com.fasterxml.jackson.databind.node.ArrayNode rows)
      throws SQLException, IOException {
    try (var q = c.prepareStatement(sql)) {
      q.setString(1, id);
      try (var r = q.executeQuery()) {
        while (r.next()) rows.add(mapper.readTree(r.getString(1)));
      }
    }
  }

  void insert(Connection c, String id, JsonNode state, long revision) throws SQLException {
    try (var q = c.prepareStatement("INSERT INTO students (student_id,profile,revision) VALUES (?,?,?)")) {
      q.setString(1, id);
      q.setString(2, profile(state).toString());
      q.setLong(3, revision);
      q.executeUpdate();
    }
    writeRows(c, id, state);
  }

  void replace(Connection c, String id, JsonNode state, long revision) throws SQLException {
    try (var q = c.prepareStatement("UPDATE students SET profile=?, revision=revision+1 WHERE student_id=? AND revision=?")) {
      q.setString(1, profile(state).toString());
      q.setString(2, id);
      q.setLong(3, revision);
      if (q.executeUpdate() != 1)
        throw new ApiException(409, "STALE_RECORD", "다른 곳에서 기록을 수정했어요. 다시 조회해 주세요.");
    }
    for (String sql : List.of("DELETE FROM course_records WHERE student_id=?",
        "DELETE FROM point_entries WHERE student_id=?", "DELETE FROM activities WHERE student_id=?",
        "DELETE FROM saved_roadmaps WHERE student_id=?")) {
      try (var q = c.prepareStatement(sql)) {
        q.setString(1, id);
        q.executeUpdate();
      }
    }
    writeRows(c, id, state);
  }

  private void writeRows(Connection c, String id, JsonNode state) throws SQLException {
    try (var q = c.prepareStatement("INSERT INTO course_records (student_id,position_no,record_id,course_id,grade,semester,details) VALUES (?,?,?,?,?,?,?)")) {
      int index = 0;
      for (var row : state.required("records")) {
        ObjectNode details = row.deepCopy();
        q.setString(1, id);
        q.setInt(2, index++);
        q.setString(3, details.remove("id").asText());
        q.setString(4, details.remove("course").asText());
        q.setString(5, details.remove("grade").asText());
        q.setInt(6, details.remove("semester").intValue());
        q.setString(7, details.toString());
        q.addBatch();
      }
      q.executeBatch();
    }
    try (var q = c.prepareStatement("INSERT INTO point_entries (student_id,position_no,entry_id,points,approved,details) VALUES (?,?,?,?,?,?)")) {
      int index = 0;
      for (var row : state.required("pointEntries")) {
        ObjectNode details = row.deepCopy();
        q.setString(1, id);
        q.setInt(2, index++);
        q.setString(3, details.remove("id").asText());
        q.setInt(4, details.remove("points").intValue());
        q.setBoolean(5, details.remove("approved").booleanValue());
        q.setString(6, details.toString());
        q.addBatch();
      }
      q.executeBatch();
    }
    try (var q = c.prepareStatement("INSERT INTO activities (student_id,position_no,activity_id,activity_type,title,semester,details) VALUES (?,?,?,?,?,?,?)")) {
      int index = 0;
      for (var row : state.required("activities")) {
        q.setString(1, id);
        q.setInt(2, index++);
        q.setString(3, row.required("id").textValue());
        q.setString(4, row.path("type").asText("활동"));
        q.setString(5, row.required("name").textValue());
        if (row.has("semester")) q.setInt(6, row.get("semester").intValue());
        else q.setNull(6, Types.INTEGER);
        q.setString(7, row.toString());
        q.addBatch();
      }
      q.executeBatch();
    }
    try (var q = c.prepareStatement("INSERT INTO saved_roadmaps (student_id,position_no,plan_id,title,job_id,is_primary,details) VALUES (?,?,?,?,?,?,?)")) {
      int index = 0;
      String activePlanId = state.path("planning").path("activePlanId").textValue();
      for (var row : state.required("savedPlans")) {
        q.setString(1, id);
        q.setInt(2, index++);
        q.setString(3, row.required("id").textValue());
        q.setString(4, row.path("label").asText(row.path("title").asText()));
        q.setString(5, row.required("job").textValue());
        q.setBoolean(6, row.required("id").asText().equals(activePlanId));
        q.setString(7, row.toString());
        q.addBatch();
      }
      q.executeBatch();
    }
  }
}
