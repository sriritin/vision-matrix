import unittest

import cv2
import numpy as np

from backend.main import depixelize_image


class DepixelizationTests(unittest.TestCase):
    def setUp(self):
        y, x = np.mgrid[0:24, 0:32]
        gray = ((x * 4 + y * 3) % 256).astype(np.uint8)
        self.image = cv2.cvtColor(gray, cv2.COLOR_GRAY2BGR)

    def test_upscale_dimensions_match_selected_factor(self):
        for scale in (2, 3, 4):
            with self.subTest(scale=scale):
                result = depixelize_image(self.image, scale, 1.0)
                self.assertEqual(result.shape, (24 * scale, 32 * scale, 3))

    def test_zero_strength_is_cubic_upscale_without_smoothing(self):
        expected = cv2.resize(self.image, (64, 48), interpolation=cv2.INTER_CUBIC)
        actual = depixelize_image(self.image, 2, 0.0)
        np.testing.assert_array_equal(actual, expected)

    def test_artifact_reduction_changes_pixels_but_preserves_dimensions(self):
        result = depixelize_image(self.image, 2, 1.0)
        self.assertEqual(result.shape, (48, 64, 3))
        cubic = cv2.resize(self.image, (64, 48), interpolation=cv2.INTER_CUBIC)
        self.assertGreater(np.abs(result.astype(np.int16) - cubic.astype(np.int16)).sum(), 0)


if __name__ == "__main__":
    unittest.main()
