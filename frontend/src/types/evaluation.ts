
import type { AnalysisModule } from "./results";

export type DatasetSplit =
  | "train"
  | "validation"
  | "test"
  | "external_test";

export type MetricValue = number | null;

export interface ModelInformation {
  model_id: string;
  model_name: string;
  architecture: string;
  version: string;
  parameters: number | null;
  gflops: number | null;
  input_size: [number, number] | null;
  training_epochs: number | null;
  best_epoch: number | null;
}

export interface DatasetInformation {
  dataset_name: string;
  dataset_version: string;
  total_images: number | null;
  train_images: number | null;
  validation_images: number | null;
  test_images: number | null;
  class_names: string[];
  class_distribution: Record<string, number> | null;
  distribution_unit: "images" | "instances" | null;
}

export interface EvaluationMetrics {
  accuracy?: MetricValue;
  precision?: MetricValue;
  recall?: MetricValue;
  f1_score?: MetricValue;

  macro_precision?: MetricValue;
  macro_recall?: MetricValue;
  macro_f1?: MetricValue;
  weighted_f1?: MetricValue;

  map50?: MetricValue;
  map50_95?: MetricValue;

  box_map50?: MetricValue;
  box_map50_95?: MetricValue;
  mask_map50?: MetricValue;
  mask_map50_95?: MetricValue;
  mean_iou?: MetricValue;

  acceptance_rate?: MetricValue;
  correction_rate?: MetricValue;
  rejection_rate?: MetricValue;

  inference_time_ms?: MetricValue;
}

export interface ClassPerformance {
  class_id: number;
  class_name: string;
  precision: MetricValue;
  recall: MetricValue;
  f1_score: MetricValue;
  support: number | null;
  ap50?: MetricValue;
  ap50_95?: MetricValue;
  mask_ap50?: MetricValue;
  mask_ap50_95?: MetricValue;
}

export interface ConfusionMatrixData {
  labels: string[];
  matrix: number[][];
  orientation: "actual_rows" | "predicted_rows";
  normalized: boolean;
}

export interface TrainingEpoch {
  epoch: number;
  train_loss?: MetricValue;
  validation_loss?: MetricValue;
  train_accuracy?: MetricValue;
  validation_accuracy?: MetricValue;
  precision?: MetricValue;
  recall?: MetricValue;
  map50?: MetricValue;
  map50_95?: MetricValue;
  mask_map50?: MetricValue;
  mask_map50_95?: MetricValue;
}

export interface CurvePoint {
  x: number;
  y: number;
}

export interface EvaluationCurve {
  name: string;
  class_name?: string;
  curve_type:
    | "precision_recall"
    | "f1_confidence"
    | "precision_confidence"
    | "recall_confidence";
  points: CurvePoint[];
}

export interface EvaluationProtocol {
  dataset_split: DatasetSplit;
  confidence_threshold: number | null;
  iou_threshold: number | null;
  averaging: "macro" | "micro" | "weighted" | null;
  hardware: string | null;
  notes: string[];
}

export interface EvaluationReport {
  schema_version: "1.0";
  report_id: string;
  module: AnalysisModule;

  data_source: "real" | "demo";
  evaluation_date: string | null;

  model: ModelInformation;
  dataset: DatasetInformation;
  protocol: EvaluationProtocol;
  metrics: EvaluationMetrics;

  class_performance: ClassPerformance[];
  confusion_matrix: ConfusionMatrixData | null;
  training_history: TrainingEpoch[];
  curves: EvaluationCurve[];

  source_files: string[];
  notes: string[];
}

export interface EvaluationRegistryResponse {
  reports: EvaluationReport[];
  total_reports: number;
}

export const EVALUATION_METRIC_LABELS: Record<
  string,
  string
> = {
  accuracy: "Accuracy",
  precision: "Precision",
  recall: "Recall",
  f1_score: "F1-score",

  macro_precision: "Macro Precision",
  macro_recall: "Macro Recall",
  macro_f1: "Macro F1-score",
  weighted_f1: "Weighted F1-score",

  map50: "mAP@50",
  map50_95: "mAP@50–95",

  box_map50: "Box mAP@50",
  box_map50_95: "Box mAP@50–95",
  mask_map50: "Mask mAP@50",
  mask_map50_95: "Mask mAP@50–95",
  mean_iou: "Mean IoU",

  acceptance_rate: "Acceptance Rate",
  correction_rate: "Correction Rate",
  rejection_rate: "Rejection Rate",

  inference_time_ms: "Inference Time",
};

export function formatEvaluationMetric(
  key: string,
  value: MetricValue | undefined
): string {
  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(value)
  ) {
    return "—";
  }

  if (key === "inference_time_ms") {
    return value >= 0 ? `${value.toFixed(2)} ms` : "—";
  }

  if (value < 0 || value > 1) {
    return "—";
  }

  return `${(value * 100).toFixed(2)}%`;
}
