"""Cherry tree, inked comic variant (2026-12-19 style update): the same model as
blossom_tree.py with ink linework and light hatching painted into its textures,
bold flat colour and slightly chunkier shapes. Built for comparison on the
prop sheet; same seed, so the shape matches blossom_tree."""

import os
import sys
import zlib

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import blossom_tree as base  # noqa: E402

TEX = 1024


def build(k):
    k.seed(zlib.crc32(b"blossom_tree"))
    base.build(k, ink=True)
