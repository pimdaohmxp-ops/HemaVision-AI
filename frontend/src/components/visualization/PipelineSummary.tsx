import type { AnnotationResult } from "../../types/results";
import "./PipelineSummary.css";

interface Props {
  result: AnnotationResult;
}

function percent(value: number | null | undefined) {
  return value == null || !Number.isFinite(value)
    ? "N/A"
    : `${(value * 100).toFixed(2)}%`;
}

export default function PipelineSummary({ result }: Props) {
  const summary = result.summary;
  const settings = result.settings;

  if (!summary || !settings) return null;

  const hasCells = summary.total_cells > 0;

  const metrics = [
    {
      label: "Detected Cells",
      value: summary.total_cells
    },
    {
      label: "High-confidence Predictions",
      value: summary.accepted_cells
    },
    {
      label: "Low-confidence Predictions",
      value: summary.review_cells
    },
    {
      label: "Mean Classification Confidence",
      value: percent(summary.mean_classification_confidence)
    }
  ];

  const stages = [
    {
      name: "Image Validation",
      status: "Completed",
      state: "done"
    },
    {
      name: "Cell Detection",
      status: hasCells
        ? `${summary.total_cells} detections`
        : "No detections",
      state: hasCells ? "done" : "warning"
    },
    {
      name: "Automatic Cropping",
      status: hasCells ? "Completed" : "Skipped",
      state: hasCells ? "done" : "skipped"
    },
    {
      name: "Cell Classification",
      status: hasCells ? "Completed" : "Skipped",
      state: hasCells ? "done" : "skipped"
    },
    {
      name: "Annotation Generation",
      status: hasCells ? "Completed" : "Empty result",
      state: hasCells ? "done" : "skipped"
    }
  ];

  const parameters = [
    {
      label: "Detection Threshold",
      value: percent(settings.detection_confidence)
    },
    {
      label: "Classification Threshold",
      value: percent(settings.classification_threshold)
    },
    {
      label: "IoU Threshold",
      value: percent(settings.iou)
    },
    {
      label: "Detection Input Size",
      value: settings.detection_imgsz
    },
    {
      label: "Classification Input Size",
      value: settings.classification_imgsz
    }
  ];

  return (
    <section className="pipeline-summary">

      <h3>Auto Annotation Pipeline Summary</h3>

      <p className="pipeline-description">
        Integrated detection, cropping and classification
      </p>

      <div className="pipeline-metrics">
        {metrics.map(item => (
          <div className="pipeline-metric" key={item.label}>
            <span>{item.label}</span>
            <strong>{item.value}</strong>
          </div>
        ))}
      </div>

      <div className="pipeline-section">

        <h4>Pipeline Execution</h4>

        {stages.map((stage, index) => (
          <div className="pipeline-stage" key={stage.name}>

            <span className={`pipeline-step ${stage.state}`}>
              {index + 1}
            </span>

            <span className="pipeline-stage-name">
              {stage.name}
            </span>

            <strong className={`pipeline-status ${stage.state}`}>
              {stage.status}
            </strong>

          </div>
        ))}

      </div>

      <div className="pipeline-section">

        <h4>Pipeline Settings</h4>

        {parameters.map(item => (
          <div className="pipeline-parameter" key={item.label}>
            <span>{item.label}</span>
            <strong>{item.value}</strong>
          </div>
        ))}

      </div>

      <div className="pipeline-notice">
        {hasCells
          ? "AI confidence does not represent human approval. All annotations require verification."
          : "No cells were detected. Automatic cropping and classification were not performed."}
      </div>

    </section>
  );
}
