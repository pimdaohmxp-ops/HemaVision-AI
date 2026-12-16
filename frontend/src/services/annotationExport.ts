import type {
  AnnotationResult,
  AnnotationItem
} from "../types/results";

export function getApprovedAnnotations(
  result: AnnotationResult
): AnnotationItem[] {
  return result.annotations.filter(
    item => item.review_status === "approved"
  );
}

export function createLabelMeAnnotation(
  result: AnnotationResult,
  imageFilename: string
) {
  const width = result.image_width;
  const height = result.image_height;

  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    throw new Error("Invalid image dimensions.");
  }

  const approved = getApprovedAnnotations(result);

  if (approved.length === 0) {
    throw new Error("No approved annotations to export.");
  }

  const shapes = approved.map(item => {
    const points = item.points;

    const validShape =
      (item.shape_type === "rectangle" &&
        points.length === 2) ||
      (item.shape_type === "polygon" &&
        points.length >= 3);

    const validPoints = points.every(
      ([x, y]) =>
        Number.isFinite(x) &&
        Number.isFinite(y) &&
        x >= 0 && x <= width &&
        y >= 0 && y <= height
    );

    if (!validShape || !validPoints) {
      throw new Error(
        `Invalid annotation geometry: ${item.id}`
      );
    }

    return {
      label: item.class_name,
      points: points,
      group_id: null,
      description: "",
      shape_type: item.shape_type,
      flags: {}
    };
  });

  return {
    version: "5.0.1",
    flags: {},
    shapes: shapes,
    imagePath: imageFilename,
    imageData: null,
    imageHeight: height,
    imageWidth: width
  };
}

export function downloadBlob(
  blob: Blob,
  filename: string
) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(
    () => URL.revokeObjectURL(url),
    1000
  );
}

export function exportLabelMe(
  result: AnnotationResult,
  imageFilename: string
) {
  const data = createLabelMeAnnotation(
    result,
    imageFilename
  );

  const filename = imageFilename.replace(
    /\.[^.]+$/,
    ""
  );

  const blob = new Blob(
    [JSON.stringify(data, null, 2)],
    { type: "application/json" }
  );

  downloadBlob(blob, `${filename}.json`);
}

export const BLOOD_CELL_CLASSES = [
  "Band Neutrophil",
  "Basophil",
  "Blast cell",
  "Eosinophil",
  "Giant platelet",
  "Lymphocyte",
  "Macrophage",
  "Mast cell",
  "Monocyte",
  "Segmented Neutrophil",
  "Toxic neutrophil",
  "nRBC"
] as const;

export type YoloExportMode =
  | "single-class"
  | "multi-class";

export function createYoloAnnotation(
  result: AnnotationResult,
  mode: YoloExportMode = "multi-class"
): string {

  const width = result.image_width;
  const height = result.image_height;

  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    throw new Error("Invalid image dimensions.");
  }

  const approved = getApprovedAnnotations(result);

  if (approved.length === 0) {
    throw new Error("No approved annotations to export.");
  }

  const lines = approved.map(item => {

    const { x1, y1, x2, y2 } = item.bbox;

    if (
      ![x1, y1, x2, y2].every(Number.isFinite) ||
      x1 < 0 ||
      y1 < 0 ||
      x2 > width ||
      y2 > height ||
      x2 <= x1 ||
      y2 <= y1
    ) {
      throw new Error(
        `Invalid bounding box: ${item.id}`
      );
    }

    const mappedClassId =
      BLOOD_CELL_CLASSES.findIndex(
        name => name === item.class_name
      );

    if (mappedClassId < 0) {
      throw new Error(
        `Unknown class: ${item.class_name}`
      );
    }

    const classId =
      mode === "single-class"
        ? 0
        : mappedClassId;

    const centerX = (x1 + x2) / (2 * width);
    const centerY = (y1 + y2) / (2 * height);

    const boxWidth = (x2 - x1) / width;
    const boxHeight = (y2 - y1) / height;

    return [
      classId,
      centerX.toFixed(8),
      centerY.toFixed(8),
      boxWidth.toFixed(8),
      boxHeight.toFixed(8)
    ].join(" ");
  });

  return lines.join("\n") + "\n";
}

export function exportYolo(
  result: AnnotationResult,
  imageFilename: string,
  mode: YoloExportMode = "multi-class"
) {

  const content = createYoloAnnotation(
    result,
    mode
  );

  const filename = imageFilename.replace(
    /\.[^.]+$/,
    ""
  );

  downloadBlob(
    new Blob(
      [content],
      { type: "text/plain" }
    ),
    `${filename}.txt`
  );
}

export function createYoloClassNames(
  mode: YoloExportMode = "multi-class"
): string {

  const names =
    mode === "single-class"
      ? ["Cell"]
      : BLOOD_CELL_CLASSES;

  return names.join("\n") + "\n";
}


export function getExportSummary(
  result: AnnotationResult
) {

  const annotations = result.annotations;

  const approved = annotations.filter(
    item => item.review_status === "approved"
  ).length;

  const pending = annotations.filter(
    item => item.review_status === "pending"
  ).length;

  const rejected = annotations.filter(
    item => item.review_status === "rejected"
  ).length;

  const total = annotations.length;

  return {
    total,
    approved,
    pending,
    rejected,
    excluded: pending + rejected,
    reviewProgress:
      total > 0
        ? ((approved + rejected) / total) * 100
        : 0,
    canExport: approved > 0,
    allReviewed: total > 0 && pending === 0
  };
}

export function validateDatasetExport(
  result: AnnotationResult,
  imageFullyReviewed: boolean
) {

  const summary = getExportSummary(result);

  if (summary.approved === 0) {
    throw new Error(
      "No approved annotations available."
    );
  }

  if (summary.pending > 0) {
    throw new Error(
      "Complete all pending annotation reviews first."
    );
  }

  if (!imageFullyReviewed) {
    throw new Error(
      "Confirm that the entire image has been reviewed."
    );
  }

  return summary;
}


export async function createDatasetZip(
  result: AnnotationResult,
  originalImage: File,
  mode: YoloExportMode,
  imageFullyReviewed: boolean
): Promise<Blob> {

  const summary = validateDatasetExport(
    result,
    imageFullyReviewed
  );

  const { default: JSZip } = await import("jszip");

  const zip = new JSZip();

  const imageFilename = originalImage.name;

  const basename = imageFilename.replace(
    /\.[^.]+$/,
    ""
  );

  const labelme = createLabelMeAnnotation(
    result,
    `../images/${imageFilename}`
  );

  const yolo = createYoloAnnotation(
    result,
    mode
  );

  zip.file(
    `images/${imageFilename}`,
    await originalImage.arrayBuffer()
  );

  zip.file(
    `labels/${basename}.txt`,
    yolo
  );

  zip.file(
    `labelme/${basename}.json`,
    JSON.stringify(labelme, null, 2)
  );

  zip.file(
    "classes.txt",
    createYoloClassNames(mode)
  );

  const metadata = {
    application: "HemaVision AI",
    export_version: "1.0",
    exported_at: new Date().toISOString(),
    source: "Human-reviewed AI annotations",
    image: {
      filename: imageFilename,
      width: result.image_width,
      height: result.image_height,
      size_bytes: originalImage.size
    },
    export_mode: mode,
    image_fully_reviewed: imageFullyReviewed,
    review_summary: summary,
    approved_annotations:
      getApprovedAnnotations(result),
    research_use_only: true,
    independently_validated: false
  };

  zip.file(
    "metadata.json",
    JSON.stringify(metadata, null, 2)
  );

  zip.file(
    "README.txt",
    [
      "HemaVision AI - Dataset Export",
      "",
      "This package contains human-approved AI annotations.",
      "",
      "Images: original uploaded images.",
      "Labels: YOLO normalized bounding boxes.",
      "LabelMe: editable JSON annotations.",
      "Classes: class names in YOLO class ID order.",
      "",
      "Pending and rejected annotations are excluded.",
      "",
      "Review the entire image for missed objects.",
      "Correct missing or inaccurate annotations before training.",
      "Verify class mapping and image format compatibility.",
      "This package is not an independently validated dataset.",
      "",
      "For research use only."
    ].join("\n")
  );

  return zip.generateAsync({
    type: "blob",
    compression: "DEFLATE",
    compressionOptions: {
      level: 3
    }
  });
}

export async function exportDatasetZip(
  result: AnnotationResult,
  originalImage: File,
  mode: YoloExportMode,
  imageFullyReviewed: boolean
) {

  const blob = await createDatasetZip(
    result,
    originalImage,
    mode,
    imageFullyReviewed
  );

  const basename = originalImage.name.replace(
    /\.[^.]+$/,
    ""
  );

  downloadBlob(
    blob,
    `${basename}_${mode}_dataset.zip`
  );
}

