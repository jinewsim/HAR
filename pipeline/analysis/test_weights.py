import unittest
from weights import section, weight, metrics


class WeightTests(unittest.TestCase):
    def test_cap_and_independent_sources(self):
        self.assertEqual(section({"개요","수업목표","1주","2주","3주","4주"},True)["points"],7)
        self.assertFalse(section({"1주"},False)["supported"])
        self.assertTrue(section({"수업목표"},False)["supported"])
        self.assertTrue(section({"개요"},True)["supported"])

    def test_missing_is_not_zero(self):
        self.assertIsNone(weight("s",[],{})["weight"])
        self.assertIsNone(weight("s",["a"],{None:{"교과목 해설"}})["weight"])

    def test_minority_and_average(self):
        hits={"a":{"수업목표","1주","2주"}}
        self.assertIsNone(weight("s",["a","b","c"],hits)["weight"])
        self.assertEqual(weight("s",["a","b"],hits)["weight"],round(4/14,4))

    def test_metrics_count_abstentions(self):
        result=metrics({"x":["a","b"],"y":[]},{"x":{"a"},"y":{"c"}})
        self.assertEqual([result[k] for k in ("tp","fp","fn","covered","exact")],[1,1,1,1,0])
        self.assertEqual(result["f1"],0.5)


if __name__=="__main__":
    unittest.main()
