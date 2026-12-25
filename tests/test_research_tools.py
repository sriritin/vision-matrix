import unittest

import cv2
import numpy as np

from backend.main import autopsy_image, degrade_image, frontier_sweep


class ResearchToolsTests(unittest.TestCase):
    def setUp(self):
        y, x = np.mgrid[0:32, 0:48]
        gray = ((x * 3 + y * 5) % 256).astype(np.uint8)
        self.image = cv2.cvtColor(gray, cv2.COLOR_GRAY2BGR)

    def test_degradation_preserves_dimensions_for_supported_kinds(self):
        for kind in ("blur", "gaussian-noise", "salt-pepper", "brightness"):
            with self.subTest(kind=kind):
                result = degrade_image(self.image, kind, 1.0)
                self.assertEqual(result.shape, self.image.shape)

    def test_degradation_rejects_unknown_kind_and_out_of_range_strength(self):
        with self.assertRaises(ValueError):
            degrade_image(self.image, "unknown", 1.0)
        with self.assertRaises(ValueError):
            degrade_image(self.image, "blur", 2.1)

    def test_autopsy_reports_reference_metrics_for_matching_dimensions(self):
        processed = cv2.GaussianBlur(self.image, (5, 5), 1.0)
        report = autopsy_image(self.image, processed)
        self.assertTrue(report["reference_valid"])
        self.assertGreaterEqual(report["changed_pixel_percentage"], 0)
        self.assertIn("laplacian_variance", report)

    def test_autopsy_marks_mismatched_reference_invalid(self):
        processed = cv2.resize(self.image, (24, 16))
        report = autopsy_image(self.image, processed)
        self.assertFalse(report["reference_valid"])
        self.assertIsNone(report["mse"])

    def test_frontier_sweep_is_bounded_and_ordered(self):
        points = frontier_sweep(self.image, "gaussian", 0.1, 5.0, 5)
        self.assertEqual(len(points), 5)
        strengths = [point["parameter"] for point in points]
        self.assertEqual(strengths, sorted(strengths))
        self.assertEqual(strengths[0], 0.1)
        self.assertEqual(strengths[-1], 5.0)


if __name__ == "__main__":
    unittest.main()
