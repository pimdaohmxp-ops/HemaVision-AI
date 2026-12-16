import { useState } from "react";
import type { AnnotationResult } from "../../types/results";
import "./CellGallery.css";

interface Props {
  result: AnnotationResult;
}

function percent(value: number | null | undefined) {
  return value == null || !Number.isFinite(value)
    ? "N/A"
    : `${(value * 100).toFixed(2)}%`;
}

export default function CellGallery({ result }: Props) {

  const [filter, setFilter] = useState("all");
  const [classFilter, setClassFilter] = useState("all");
  const [expandedId, setExpandedId] =
    useState<number | null>(null);

  const cells = result.cells ?? [];

  const reviewMap = new Map(
    result.annotations.map(item => [
      item.id,
      item.review_status
    ])
  );

  const classes = Array.from(new Set(
    cells.map(cell => cell.class_name)
  )).sort();

  const filtered = cells.filter(cell => {

    const matchesClass =
      classFilter === "all" ||
      cell.class_name === classFilter;

    const matchesConfidence =
      filter === "all" ||
      (filter === "high" && !cell.needs_review) ||
      (filter === "low" && cell.needs_review);

    return matchesClass && matchesConfidence;
  });

  if (!result.summary) return null;

  return (
    <section className="cell-gallery">

      <header>
        <h3>Cropped Cell Gallery</h3>
        <p>
          Individual cell images and classification predictions
        </p>
      </header>

      <div className="cell-gallery-toolbar">

        <label>
          AI Confidence

          <select
            value={filter}
            onChange={event =>
              setFilter(event.target.value)
            }
          >
            <option value="all">All Cells</option>
            <option value="high">High Confidence</option>
            <option value="low">Low Confidence</option>
          </select>

        </label>

        <label>
          Predicted Class

          <select
            value={classFilter}
            onChange={event =>
              setClassFilter(event.target.value)
            }
          >
            <option value="all">All Classes</option>

            {classes.map(name => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}

          </select>

        </label>

        <span className="cell-gallery-count">
          Showing {filtered.length} of {cells.length} cells
        </span>

      </div>

      {filtered.length === 0 && (

        <div className="cell-gallery-empty">

          <strong>
            {cells.length === 0
              ? "No Cropped Cells Available"
              : "No Matching Cells"}
          </strong>

          <p>
            {cells.length === 0
              ? "No cells were detected. Automatic cropping and classification were not performed."
              : "Try changing the gallery filters."}
          </p>

        </div>

      )}

      <div className="cell-gallery-grid">

        {filtered.map(cell => (

          <article
            key={cell.cell_id}
            className="cell-gallery-card"
          >

            <img
              src={cell.crop_preview.data_url}
              alt={`Cell ${cell.cell_id}: ${cell.class_name}`}
              loading="lazy"
            />

            <div className="cell-gallery-body">

              <span className="cell-gallery-id">
                Cell #{String(cell.cell_id).padStart(3, "0")}
              </span>

              <h4>{cell.class_name}</h4>

              <div className="cell-gallery-detail">
                <span>Detection</span>
                <strong>
                  {percent(cell.detection_confidence)}
                </strong>
              </div>

              <div className="cell-gallery-detail">
                <span>Classification</span>
                <strong>
                  {percent(cell.classification_confidence)}
                </strong>
              </div>

              <div className={
                cell.needs_review
                  ? "cell-gallery-low"
                  : "cell-gallery-high"
              }>
                {cell.needs_review
                  ? "Low Confidence"
                  : "High Confidence"}
              </div>

              <div className="cell-gallery-review">
                Human Review: {
                  reviewMap.get(cell.cell_id) ?? "pending"
                }
              </div>

              <button
                type="button"
                className="cell-gallery-button"
                onClick={() => setExpandedId(
                  expandedId === cell.cell_id
                    ? null
                    : cell.cell_id
                )}
              >
                {expandedId === cell.cell_id
                  ? "Hide Predictions"
                  : "View Top 5 Predictions"}
              </button>

              {expandedId === cell.cell_id && (

                <div className="cell-gallery-predictions">

                  {cell.top5.map(prediction => (

                    <div key={prediction.class_id}>

                      <div className="cell-gallery-detail">
                        <span>{prediction.class_name}</span>
                        <strong>
                          {percent(prediction.confidence)}
                        </strong>
                      </div>

                      <div className="cell-gallery-track">
                        <div style={{
                          width: `${Math.max(
                            0,
                            Math.min(
                              100,
                              prediction.confidence * 100
                            )
                          )}%`
                        }} />
                      </div>

                    </div>

                  ))}

                </div>

              )}

            </div>

          </article>

        ))}

      </div>

    </section>
  );
}
