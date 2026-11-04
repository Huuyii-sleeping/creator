// Shared real-world dimensions in metres. Blender reads the same JSON literal.
// Basket dimensions use the named FIBA reference; player height is user-confirmed.
export const PHYSICAL_DIMENSIONS = {
  "unit": "metre",
  "sourceUrl": "https://assets.fiba.basketball/image/upload/documents-corporate-fiba-official-rules-2024-official-basketball-rules-and-basketball-equipment.pdf",
  "sourceEdition": "FIBA Basketball Equipment 2024, sections 1.1, 1.2, 1.3 and 2, pages 7-12",
  "playerHeightM": 1.8,
  "playerHeightSource": "user-confirmed 2026-10-22",
  "importedPlayerRestHeightM": 1.85,
  "courtSurfaceYM": 0.05,
  "ringTopHeightM": 3.05,
  "ringInsideDiameterM": 0.45,
  "ringTubeDiameterM": 0.018,
  "backboardWidthM": 1.8,
  "backboardHeightM": 1.05,
  "backboardThicknessM": 0.012,
  "backboardBottomHeightM": 2.9,
  "boardTargetWidthM": 0.59,
  "boardTargetHeightM": 0.45,
  "boardLineWidthM": 0.05,
  "ringInsideToBoardM": 0.151,
  "netLengthM": 0.425,
  "ballCircumferenceM": 0.76,
  "unmeasuredObjects": [
    "fence height and thickness",
    "gate and caster dimensions",
    "cabinet dimensions",
    "hoop base and support footprint"
  ]
} as const;
