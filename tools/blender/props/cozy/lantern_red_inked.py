"""Red chōchin, inked comic variant (2026-12-19 style update): the same model as
lantern_red.py with ink linework and light hatching painted into its textures,
bold flat colour and slightly chunkier shapes. Built for comparison on the
prop sheet; same seed, so the shape matches lantern_red."""

import os
import sys
import zlib

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lantern_red as base  # noqa: E402

TEX = 512


def build(k):
    k.seed(zlib.crc32(b"lantern_red"))
    base.build(k, ink=True)
