import unittest

from pilot.lab import FACTORS, Sample, arm, evaluate, score


class Lab(unittest.TestCase):
    def test_score(self):
        ratings = dict.fromkeys(FACTORS, 5)
        self.assertEqual(score(ratings), 100)
        self.assertIsNone(score(dict(ratings, compliance=2)))
        with self.assertRaises(ValueError):
            score({})

    def test_assignment(self):
        ids = range(100)
        first = [arm("test", i) for i in ids]
        self.assertEqual(first, [arm("test", i) for i in ids])
        self.assertEqual(set(first), {"variant", "control"})

    def test_analysis(self):
        a = Sample(400, 300, 90, 12, 120, 100, 5, 10, 7)
        b = Sample(400, 300, 90, 85, 850, 750, 5, 10, 7)
        self.assertEqual(a.metrics()["net"], 85)
        self.assertEqual(evaluate(a, b, budget=20), "insufficient evidence")
        self.assertEqual(evaluate(a, b, budget=19), "stop and roll back")
        self.assertEqual(evaluate(a, b, budget=20, closed=True), "review variant")
        self.assertEqual(evaluate(a, a, budget=20, closed=True), "inconclusive")
