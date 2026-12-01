package kr.ac.hansung.har.api;

import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

@RestControllerAdvice
public class ApiErrors {
  @ExceptionHandler(ApiException.class)
  ResponseEntity<?> domain(ApiException e) {
    return error(e.status, e.code, e.getMessage());
  }

  @ExceptionHandler(HttpMessageNotReadableException.class)
  ResponseEntity<?> json() {
    return error(400, "MALFORMED_JSON", "유효한 JSON 본문이 필요합니다.");
  }

  @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
  ResponseEntity<?> media() {
    return error(415, "UNSUPPORTED_MEDIA_TYPE", "Content-Type: application/json을 사용해 주세요.");
  }

  @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
  ResponseEntity<?> method() {
    return error(405, "METHOD_NOT_ALLOWED", "지원하지 않는 메서드입니다.");
  }

  @ExceptionHandler(NoResourceFoundException.class)
  ResponseEntity<?> missing() {
    return error(404, "NOT_FOUND", "요청한 API가 없습니다.");
  }

  @ExceptionHandler(MethodArgumentTypeMismatchException.class)
  ResponseEntity<?> parameter() {
    return error(400, "INVALID_PARAMETER", "쿼리 매개변수의 형식을 확인해 주세요.");
  }

  @ExceptionHandler(Exception.class)
  ResponseEntity<?> internal() {
    return error(500, "INTERNAL_ERROR", "요청을 처리하지 못했습니다.");
  }

  private ResponseEntity<?> error(int status, String code, String message) {
    return ResponseEntity.status(status)
        .header("Cache-Control", "no-store")
        .body(Map.of("status", status, "code", code, "message", message));
  }
}
