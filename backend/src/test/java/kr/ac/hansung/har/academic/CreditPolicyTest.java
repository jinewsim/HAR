package kr.ac.hansung.har.academic;

import static org.junit.jupiter.api.Assertions.*;
import kr.ac.hansung.har.academic.CreditPolicy.Previous;
import org.junit.jupiter.api.Test;

class CreditPolicyTest {
  private Previous term(int credits, double gpa, boolean f) {
    return new Previous(credits, gpa, f, false, false, false, false);
  }

  @Test void regularAndHonors() {
    assertEquals(18, CreditPolicy.calculate(2016, null).maximum());
    assertEquals(20, CreditPolicy.calculate(2015, null).base());
    assertEquals(23, CreditPolicy.calculate(2015, term(20, 4, false)).maximum());
    var honors = CreditPolicy.calculate(2025, term(15, 4, false));
    assertEquals(21, honors.maximum());
    assertEquals(0, honors.carry());
    assertEquals(18, CreditPolicy.calculate(2025, term(18, 4, true)).maximum());
    assertEquals(0, CreditPolicy.calculate(2025, term(14, 4, false)).bonus());
    assertThrows(IllegalArgumentException.class, () -> term(18, Double.NaN, false));
  }

  @Test void warningOverridesCarryEvenWhenCleared() {
    assertEquals(15, CreditPolicy.calculate(2025, term(15, 1.74, false)).maximum());
    assertEquals(18, CreditPolicy.calculate(2025, term(18, 1.75, false)).maximum());
    assertEquals(18, CreditPolicy.calculate(2025,
        new Previous(15, 1.6, false, true, false, false, false)).maximum());
  }

  @Test void carryIsCappedAndNotRenewed() {
    for (int credits : new int[]{14,15,16,17,18,21}) {
      var limit = CreditPolicy.calculate(2025, term(credits, 3, false));
      assertEquals(Math.max(18, Math.min(21, 36 - credits)), limit.maximum());
    }
    for (int i = 0; i < 3; i++)
      assertEquals(0, CreditPolicy.calculate(2025,
          new Previous(15, 3, false, false, i == 0, i == 1, i == 2)).carry());
  }
}
