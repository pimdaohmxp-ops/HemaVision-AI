
import type {
  EvaluationReport,
} from "../types/evaluation";

function downloadFile(
  content: string,
  filename: string,
  mimeType: string
) {

  const blob = new Blob(
    [content],
    { type: mimeType }
  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);

  link.click();
  link.remove();

  setTimeout(
    () => URL.revokeObjectURL(url),
    1000
  );
}

function safeFilename(value: string) {

  return value.replace(
    /[^a-zA-Z0-9_-]/g,
    "_"
  );
}

export function exportEvaluationJSON(
  report: EvaluationReport
) {

  downloadFile(
    JSON.stringify(report, null, 2),
    `${safeFilename(report.report_id)}.json`,
    "application/json;charset=utf-8"
  );
}

export function exportAllEvaluations(
  reports: EvaluationReport[]
) {

  const archive = {
    schema_version: "1.0",
    exported_at: new Date().toISOString(),
    total_reports: reports.length,
    reports,
  };

  downloadFile(
    JSON.stringify(archive, null, 2),
    "HemaVision_Evaluation_Archive.json",
    "application/json;charset=utf-8"
  );
}

function csvCell(value: unknown): string {

  let text =
    value === null || value === undefined
      ? ""
      : String(value);

  // Prevent spreadsheet formula injection.
  if (/^[\s]*[=+\-@]/.test(text)) {
    text = "'" + text;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

export function exportEvaluationCSV(
  reports: EvaluationReport[]
) {

  const headers = [
    "Report ID",
    "Module",
    "Model",
    "Version",
    "Data Source",
    "Dataset",
    "Dataset Version",
    "Evaluation Split",
    "Metric",
    "Value",
    "Unit",
  ];

  const rows: unknown[][] = [headers];

  for (const report of reports) {

    for (
      const [metric, value] of
      Object.entries(report.metrics)
    ) {

      rows.push([
        report.report_id,
        report.module,
        report.model.model_name,
        report.model.version,
        report.data_source,
        report.dataset.dataset_name,
        report.dataset.dataset_version,
        report.protocol.dataset_split,
        metric,
        value,
        metric === "inference_time_ms"
          ? "ms"
          : "fraction_0_to_1",
      ]);
    }
  }

  const csv = rows
    .map(
      (row) =>
        row.map(csvCell).join(",")
    )
    .join("\r\n");

  downloadFile(
    "\uFEFF" + csv,
    "HemaVision_Evaluation_Metrics.csv",
    "text/csv;charset=utf-8"
  );
}

export function downloadEvaluationTemplate() {

  const template = {
    schema_version: "1.0",
    report_id: "",
    module: "Detection",
    data_source: "real",
    evaluation_date: null,

    model: {
      model_id: "",
      model_name: "",
      architecture: "",
      version: "",
      parameters: null,
      gflops: null,
      input_size: null,
      training_epochs: null,
      best_epoch: null,
    },

    dataset: {
      dataset_name: "",
      dataset_version: "",
      total_images: null,
      train_images: null,
      validation_images: null,
      test_images: null,
      class_names: [],
      class_distribution: null,
      distribution_unit: null,
    },

    protocol: {
      dataset_split: "test",
      confidence_threshold: null,
      iou_threshold: null,
      averaging: null,
      hardware: null,
      notes: [],
    },

    metrics: {},

    class_performance: [],

    confusion_matrix: null,

    training_history: [],

    curves: [],

    source_files: [],

    notes: [],
  };

  downloadFile(
    JSON.stringify(template, null, 2),
    "HemaVision_Evaluation_Template.json",
    "application/json;charset=utf-8"
  );
}
