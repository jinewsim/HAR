package kr.ac.hansung.har.student;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;

@Configuration(proxyBeanMethods = false)
@Profile("student-demo & !student-db-test")
class StudentDatabaseConfig {
  @Bean(destroyMethod = "close")
  HikariDataSource studentDataSource(@Value("${HAR_DB_PASSWORD}") String password) {
    return connect(password);
  }

  static HikariDataSource connect(String password) {
    if (password == null || password.isBlank()) throw new IllegalArgumentException("HAR_DB_PASSWORD required");
    var settings = new HikariConfig();
    settings.setJdbcUrl("jdbc:mysql://127.0.0.1:13306/har?sslMode=REQUIRED&connectionTimeZone=UTC&connectTimeout=5000&socketTimeout=15000");
    settings.setUsername("har_app");
    settings.setPassword(password);
    settings.setMaximumPoolSize(5);
    settings.setMinimumIdle(1);
    settings.setConnectionTimeout(6000);
    settings.setTransactionIsolation("TRANSACTION_REPEATABLE_READ");
    return new HikariDataSource(settings);
  }
}
