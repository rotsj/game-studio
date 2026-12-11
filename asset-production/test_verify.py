import json
import struct
import unittest

from verify import retain_equivalent_peaks


class DecoderPeakTests(unittest.TestCase):
    def test_only_one_step_for_the_same_sample_is_accepted(self):
        baseline = {"id": "test/cue", "sha256": "a" * 64, "peak": 0.75}
        previous = json.dumps({"packs": [{"audio": [baseline]}]})
        bits = struct.unpack("<I", struct.pack("<f", baseline["peak"]))[0]
        for steps, checksum, accepted in (
            (-2, baseline["sha256"], False),
            (-1, baseline["sha256"], True),
            (1, baseline["sha256"], True),
            (2, baseline["sha256"], False),
            (1, "b" * 64, False),
        ):
            with self.subTest(steps=steps, checksum=checksum):
                peak = round(struct.unpack("<f", struct.pack("<I", bits + steps))[0], 8)
                sample = {**baseline, "sha256": checksum, "peak": peak}
                retain_equivalent_peaks({"packs": [{"audio": [sample]}]}, previous)
                self.assertEqual(sample["peak"], baseline["peak"] if accepted else peak)
                self.assertEqual(sample["sha256"], checksum)
