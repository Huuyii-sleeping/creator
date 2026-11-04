# Portable approved references

`dormitory-approved-room-arrangement.json` copies the 27 room/bay/row entries from the user-approved 2026-10-30 drawing without changing their ordering. The original full drawing artifact is archived locally.

`avatar-source-reference.json` is a small fingerprint of the source-verified indexed geometry and three PNGs, plus the verified FBX source hashes. `tools/verify_avatar_source_reference.mts` refuses to generate it unless the original supplied GLB checksum, all 4,499,262 normalized indexed corners, every UV, all three textures and both source FBX hashes match. The normal tests check exact Float64 little-endian corner streams and textures, then retain the skeleton, skin, animation and per-frame motion checks. Original GLB/FBX caches are required only to regenerate this reference, not to run the suite.
