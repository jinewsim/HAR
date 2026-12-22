package kr.ac.hansung.har.auth;

import java.io.*;
import java.nio.file.*;
import java.security.SecureRandom;
import java.sql.*;
import java.util.*;
import javax.sql.DataSource;
import kr.ac.hansung.har.api.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.security.crypto.password.Pbkdf2PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
@Profile("student-demo")
@DependsOn("demoStudentStore")
final class StudentAccounts {
  private final DataSource ds;
  private final Pbkdf2PasswordEncoder encoder = new Pbkdf2PasswordEncoder("", 16, 600000,
      Pbkdf2PasswordEncoder.SecretKeyFactoryAlgorithm.PBKDF2WithHmacSHA256);
  private final String dummy = encoder.encode(UUID.randomUUID().toString());

  StudentAccounts(DataSource ds, @Value("${har.demo.credentials:.local/mysql/student-logins.properties}") String path)
      throws IOException, SQLException {
    this.ds = ds;
    Path file = Path.of(path);
    try (var c = ds.getConnection()) {
      c.setAutoCommit(false);
      try {
        // Lock in a stable order before checking accounts. A waiting startup must see the last commit.
        var pending = new LinkedHashSet<String>();
        try (var q = c.prepareStatement("SELECT student_id FROM students ORDER BY student_id FOR UPDATE");
             var rows = q.executeQuery()) {
          while (rows.next()) pending.add(rows.getString(1));
        }
        try (var q = c.prepareStatement("SELECT student_id FROM student_accounts");
             var rows = q.executeQuery()) {
          while (rows.next()) pending.remove(rows.getString(1));
        }
        if (!pending.isEmpty()) {
          var passwords = credentials(file, pending);
          try (var q = c.prepareStatement("INSERT INTO student_accounts(student_id,password_hash) VALUES (?,?)")) {
            for (String id : pending) {
              String pw = passwords.getProperty(id);
              q.setString(1, id);
              q.setString(2, encoder.encode(pw));
              q.addBatch();
            }
            q.executeBatch();
          }
        }
        c.commit();
      } catch (Exception e) {
        c.rollback();
        throw e;
      }
    }
  }

  private static Properties credentials(Path file, Set<String> pending) throws IOException {
    byte[] original;
    try {
      original = Files.readAllBytes(file);
    } catch (NoSuchFileException missing) {
      original = new byte[0];
    }
    var passwords = new Properties();
    passwords.load(new ByteArrayInputStream(original));
    for (String id : passwords.stringPropertyNames()) {
      if (passwords.getProperty(id).length() < 16) throw new IOException("Invalid demo credential for " + id);
    }
    var added = new Properties();
    var random = new SecureRandom();
    for (String id : pending) {
      if (passwords.containsKey(id)) continue;
      byte[] bytes = new byte[18];
      random.nextBytes(bytes);
      added.setProperty(id, Base64.getUrlEncoder().withoutPadding().encodeToString(bytes));
    }
    if (added.isEmpty()) return passwords;

    // Publish before committing hashes so a retry can reuse the same credentials after rollback.
    Path temp = Files.createTempFile(file.toAbsolutePath().getParent(), "student-logins-", ".tmp");
    try {
      try (var out = Files.newOutputStream(temp)) {
        out.write(original);
        if (original.length > 0) out.write('\n');
        added.store(out, "HAR local demo only. Keep private.");
      }
      try {
        Files.move(temp, file, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
      } catch (AtomicMoveNotSupportedException | FileAlreadyExistsException unsupported) {
        Files.move(temp, file, StandardCopyOption.REPLACE_EXISTING);
      }
    } finally {
      Files.deleteIfExists(temp);
    }
    passwords.putAll(added);
    return passwords;
  }

  void authenticate(String id, String password) {
    if (id.isBlank() || id.length() > 32 || password.isEmpty() || password.length() > 128)
      throw denied();
    try (var c = ds.getConnection()) {
      c.setAutoCommit(false);
      try (var q = c.prepareStatement("SELECT password_hash,failures,locked_until FROM student_accounts WHERE student_id=? FOR UPDATE")) {
        q.setString(1,id);
        try (var r = q.executeQuery()) {
          if (!r.next()) {
            encoder.matches(password,dummy);
            throw denied();
          }
          long now = System.currentTimeMillis();
          long until = r.getLong("locked_until");
          if (until > now) throw new ApiException(429,"LOGIN_THROTTLED","잠시 후 다시 시도해 주세요.");
          boolean ok = encoder.matches(password, r.getString("password_hash"));
          int failures = ok ? 0 : (until == 0 ? r.getInt("failures") : 0) + 1;
          try (var update = c.prepareStatement("UPDATE student_accounts SET failures=?,locked_until=? WHERE student_id=?")) {
            update.setInt(1, failures);
            update.setLong(2, failures >= 5 ? now + 60000 : 0);
            update.setString(3, id);
            update.executeUpdate();
          }
          c.commit();
          if (!ok) throw denied();
        }
      } catch (SQLException | RuntimeException ex) {
        c.rollback();
        throw ex;
      }
    } catch (SQLException ex) {
      throw new ApiException(503,"AUTH_UNAVAILABLE","로그인 서비스 연결을 확인해 주세요.");
    }
  }

  private static ApiException denied() {
    return new ApiException(401,"LOGIN_FAILED","아이디 또는 비밀번호를 확인해 주세요.");
  }
}
