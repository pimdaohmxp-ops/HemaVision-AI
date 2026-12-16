
// ========================================
// HemaVision AI - Result Data Types
// ========================================


// ----------------------------------------
// 1. Common Types
// ----------------------------------------

export type AnalysisModule =
  | "Detection"
  | "Classification"
  | "Segmentation"
  | "Auto Annotation";


export type Point = [number, number];


export type ClassCounts = Record<string, number>;


export interface BoundingBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}


export interface ImageMetadata {
  filename: string;
  format: string;
  width: number;
  height: number;
  mode: string;
  size_bytes: number;
  size_mb: number;
}


export interface AnalysisSettings {
  confidence: number;
  iou: number;
}


// ----------------------------------------
// 2. Detection Results
// ----------------------------------------

export interface DetectionItem {
  id: number;
  class_id: number;
  class_name: string;
  confidence: number;
  bbox: BoundingBox;
}


export interface DetectionResult {
  task: "detection";
  total_cells: number;
  class_counts: ClassCounts;
  detections: DetectionItem[];
  coordinate_format: "xyxy";
  coordinate_unit: "pixels";
}


// ----------------------------------------
// 3. Classification Results
// ----------------------------------------

export interface ClassPrediction {
  class_id: number;
  class_name: string;
  confidence: number;
}


export interface ClassificationResult {
  task: "classification";
  class_id: number;
  class_name: string;
  confidence: number;
  total_classes: number;

  top_predictions: ClassPrediction[];
  class_probabilities: ClassPrediction[];

  confidence_threshold: number;
  accepted: boolean;
}


// ----------------------------------------
// 4. Segmentation Results
// ----------------------------------------

export interface SegmentationItem {
  id: number;
  class_id: number;
  class_name: string;
  confidence: number;

  bbox: BoundingBox;

  polygon: Point[];
  mask_area_pixels: number;
  polygon_points: number;
}


export interface SegmentationResult {
  task: "segmentation";
  segmentation_type: "instance";

  total_cells: number;
  class_counts: ClassCounts;

  segments: SegmentationItem[];

  coordinate_format: "xyxy";
  coordinate_unit: "pixels";
  mask_format: "polygon";
}


// ----------------------------------------
// 5. Auto Annotation Results
// ----------------------------------------

export type AnnotationShape =
  | "rectangle"
  | "polygon";


export type ReviewStatus =
  | "pending"
  | "approved"
  | "rejected";


export interface AnnotationItem {
  id: number;
  class_id: number;
  class_name: string;

  label: string;
  confidence: number;

  shape_type: AnnotationShape;
  points: Point[];

  bbox: BoundingBox;

  review_status: ReviewStatus;
  needs_review?: boolean;
}


export interface ImagePreview {
  mime_type: string;
  width: number;
  height: number;
  original_width: number;
  original_height: number;
  data_url: string;
}

export interface PipelineCell {
  cell_id: number;
  bbox: [number, number, number, number];
  crop_bbox: [number, number, number, number];
  detection_confidence: number;
  class_id: number;
  class_name: string;
  classification_confidence: number;
  top5: ClassPrediction[];
  needs_review: boolean;
  crop_preview: ImagePreview;
}

export interface PipelineClassDistribution {
  class_name: string;
  predicted_count: number;
  accepted_count: number;
  percentage: number;
}

export interface PipelineSummary {
  total_cells: number;
  accepted_cells: number;
  review_cells: number;
  mean_classification_confidence: number | null;
  class_distribution: PipelineClassDistribution[];
}

export interface PipelineSettings {
  detection_confidence: number;
  classification_threshold: number;
  iou: number;
  detection_imgsz: number;
  classification_imgsz: number;
}

export interface AnnotationResult {
  source?: "MODEL_INFERENCE";
  status?: "success" | "no_detections";
  image_size?: {
    width: number;
    height: number;
  };
  settings?: PipelineSettings;
  summary?: PipelineSummary;
  cells?: PipelineCell[];
  annotated_image?: ImagePreview;

  task: "auto_annotation";

  annotation_type: AnnotationShape;

  total_annotations: number;
  class_counts: ClassCounts;

  annotations: AnnotationItem[];

  coordinate_unit: "pixels";
  review_required: boolean;

  image_width: number;
  image_height: number;
}


// ----------------------------------------
// 6. Unified AI Results
// ----------------------------------------

export type AnalysisResult =
  | DetectionResult
  | ClassificationResult
  | SegmentationResult
  | AnnotationResult;


// ----------------------------------------
// 7. API Response
// ----------------------------------------

interface BaseAnalysisResponse {
  module: AnalysisModule;
  message: string;
  settings: AnalysisSettings;
  image: ImageMetadata;
}


export interface PendingAnalysisResponse
  extends BaseAnalysisResponse {

  status: "image_received";
  inference_status: "model_pending";

  model_ready: false;
  results: null;
}


export interface SuccessfulAnalysisResponse
  extends BaseAnalysisResponse {

  status: "success";
  inference_status: "success";

  model_ready: true;
  results: AnalysisResult;
}


export type AnalysisResponse =
  | PendingAnalysisResponse
  | SuccessfulAnalysisResponse;


// ----------------------------------------
// 8. Visualization Settings
// ----------------------------------------

export interface VisualizationSettings {
  showBoundingBoxes: boolean;
  showMasks: boolean;
  showLabels: boolean;
  showConfidence: boolean;

  maskOpacity: number;
  confidenceThreshold: number;
}


export const DEFAULT_VISUALIZATION_SETTINGS:
  VisualizationSettings = {

    showBoundingBoxes: true,
    showMasks: true,
    showLabels: true,
    showConfidence: true,

    maskOpacity: 0.4,
    confidenceThreshold: 0.2
};


// ----------------------------------------
// 9. Type Guards
// ----------------------------------------

export function isDetectionResult(
  result: AnalysisResult | null
): result is DetectionResult {

  return result?.task === "detection";
}


export function isClassificationResult(
  result: AnalysisResult | null
): result is ClassificationResult {

  return result?.task === "classification";
}


export function isSegmentationResult(
  result: AnalysisResult | null
): result is SegmentationResult {

  return result?.task === "segmentation";
}


export function isAnnotationResult(
  result: AnalysisResult | null
): result is AnnotationResult {

  return result?.task === "auto_annotation";
}
