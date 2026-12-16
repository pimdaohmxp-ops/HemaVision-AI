import assert from "node:assert/strict";
import JSZip from "jszip";

import {
  getApprovedAnnotations,
  getExportSummary,
  validateDatasetExport,
  createLabelMeAnnotation,
  createYoloAnnotation,
  createYoloClassNames,
  createDatasetZip
} from "../src/services/annotationExport.ts";

function makeAnnotation(id, status) {
  return {
    id,
    class_id: 5,
    class_name: "Lymphocyte",
    label: "Lymphocyte",
    confidence: 0.95,
    shape_type: "rectangle",
    points: [[20, 30], [60, 70]],
    bbox: {
      x1: 20,
      y1: 30,
      x2: 60,
      y2: 70
    },
    review_status: status
  };
}

const result = {
  task: "auto_annotation",
  annotation_type: "rectangle",
  image_width: 100,
  image_height: 100,
  total_annotations: 3,
  class_counts: { Lymphocyte: 3 },
  coordinate_unit: "pixels",
  review_required: true,
  annotations: [
    makeAnnotation(1, "approved"),
    makeAnnotation(2, "pending"),
    makeAnnotation(3, "rejected")
  ]
};

assert.equal(getApprovedAnnotations(result).length, 1);

const summary = getExportSummary(result);

assert.equal(summary.approved, 1);
assert.equal(summary.pending, 1);
assert.equal(summary.rejected, 1);

console.log("01 Approved-only filtering: PASS");

const labelme = createLabelMeAnnotation(
  result,
  "synthetic_test.png"
);

assert.equal(labelme.shapes.length, 1);
assert.equal(labelme.shapes[0].label, "Lymphocyte");
assert.equal(labelme.imageWidth, 100);
assert.equal(labelme.imageHeight, 100);

console.log("02 LabelMe JSON generation: PASS");

const multi = createYoloAnnotation(
  result,
  "multi-class"
);

assert.equal(
  multi.trim(),
  "5 0.40000000 0.50000000 0.40000000 0.40000000"
);

console.log("03 Multi-class YOLO coordinates: PASS");

const single = createYoloAnnotation(
  result,
  "single-class"
);

assert.equal(
  single.trim(),
  "0 0.40000000 0.50000000 0.40000000 0.40000000"
);

console.log("04 Single-class YOLO coordinates: PASS");

assert.equal(
  createYoloClassNames("multi-class").trim().split("\n").length,
  12
);

assert.equal(
  createYoloClassNames("single-class").trim(),
  "Cell"
);

console.log("05 Class mapping: PASS");

assert.throws(() =>
  validateDatasetExport(result, true)
);

console.log("06 Pending annotation protection: PASS");

const reviewed = {
  ...result,
  review_required: false,
  annotations: [
    makeAnnotation(1, "approved"),
    makeAnnotation(2, "rejected"),
    makeAnnotation(3, "rejected")
  ]
};

assert.throws(() =>
  validateDatasetExport(reviewed, false)
);

console.log("07 Image confirmation protection: PASS");

const rejectedOnly = {
  ...reviewed,
  annotations: [
    makeAnnotation(1, "rejected")
  ]
};

assert.throws(() =>
  validateDatasetExport(rejectedOnly, true)
);

console.log("08 Zero-approved protection: PASS");

const imageBytes = new Uint8Array([1, 2, 3, 4]);

const image = new File(
  [imageBytes],
  "synthetic_test.png",
  { type: "image/png" }
);

const blob = await createDatasetZip(
  reviewed,
  image,
  "multi-class",
  true
);

const zip = await JSZip.loadAsync(
  await blob.arrayBuffer()
);

const expectedFiles = [
  "images/synthetic_test.png",
  "labels/synthetic_test.txt",
  "labelme/synthetic_test.json",
  "classes.txt",
  "metadata.json",
  "README.txt"
];

for (const filename of expectedFiles) {
  assert.ok(zip.file(filename), filename);
}

console.log("09 ZIP file structure: PASS");

const savedImage = await zip
  .file("images/synthetic_test.png")
  .async("uint8array");

assert.deepEqual(savedImage, imageBytes);

console.log("10 Original file preservation: PASS");

const savedLabel = await zip
  .file("labels/synthetic_test.txt")
  .async("string");

assert.equal(savedLabel.trim(), multi.trim());

console.log("11 ZIP annotation content: PASS");

const metadata = JSON.parse(
  await zip.file("metadata.json").async("string")
);

assert.equal(metadata.review_summary.approved, 1);
assert.equal(metadata.review_summary.rejected, 2);
assert.equal(metadata.independently_validated, false);

console.log("12 Export metadata: PASS");

console.log("\nALL 12 EXPORT SERVICE TESTS PASSED");
