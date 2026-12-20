"""Shop-door plant, inked comic variant (2026-12-19 style update): the same model as
potted_plant.py with ink linework and light hatching painted into its textures,
bold flat colour and slightly chunkier shapes. Built for comparison on the
prop sheet; same seed, so the shape matches potted_plant."""

import os
import sys
import zlib

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import potted_plant as base  # noqa: E402

TEX = 512


def build(k):
    k.seed(zlib.crc32(b"potted_plant"))
    base.build(k, ink=True)
