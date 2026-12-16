import type { AnnotationResult } from "../../types/results";
import "./PipelineDistribution.css";

interface Props {
  result: AnnotationResult;
}

export default function PipelineDistribution({ result }: Props) {

  const summary = result.summary;

  if (!summary) return null;

  const rows = summary.class_distribution;

  const approved = result.annotations.filter(
    item => item.review_status === "approved"
  );

  const rejected = result.annotations.filter(
    item => item.review_status === "rejected"
  );

  const pending = result.annotations.filter(
    item => item.review_status === "pending"
  );

  return (
    <section className="pipeline-distribution">

      <h3>Blood Cell Class Distribution</h3>

      <p>
        Distribution of AI-predicted blood cell types
      </p>

      <div className="pd-metrics">

        {[
          ["Total Predictions", summary.total_cells],
          ["Target Classes", rows.length],
          ["High Confidence", summary.accepted_cells],
          ["Human Approved", approved.length]
        ].map(([label, value]) => (
          <div className="pd-metric" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}

      </div>

      <div className="pd-chart">

        <h4>Predicted Class Distribution</h4>

        {rows.map(row => (

          <div
            className="pd-chart-row"
            key={row.class_name}
          >

            <div className="pd-chart-label">

              <span>{row.class_name}</span>

              <strong>
                {row.predicted_count}
                {" "}
                ({row.percentage.toFixed(1)}%)
              </strong>

            </div>

            <div className="pd-track">
              <div
                className="pd-fill"
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(100, row.percentage)
                  )}%`
                }}
              />
            </div>

          </div>

        ))}

      </div>

      <h4>Detailed Class Statistics</h4>

      <div className="pd-table-wrapper">

        <table className="pd-table">

          <thead>
            <tr>
              <th>Cell Type</th>
              <th>Predicted</th>
              <th>High Conf.</th>
              <th>Low Conf.</th>
              <th>Approved</th>
              <th>Rejected</th>
              <th>Pending</th>
              <th>Share</th>
            </tr>
          </thead>

          <tbody>

            {rows.map(row => (

              <tr key={row.class_name}>

                <td>{row.class_name}</td>

                <td>{row.predicted_count}</td>

                <td>{row.accepted_count}</td>

                <td>
                  {row.predicted_count - row.accepted_count}
                </td>

                <td>
                  {approved.filter(
                    item => item.class_name === row.class_name
                  ).length}
                </td>

                <td>
                  {rejected.filter(
                    item => item.class_name === row.class_name
                  ).length}
                </td>

                <td>
                  {pending.filter(
                    item => item.class_name === row.class_name
                  ).length}
                </td>

                <td>{row.percentage.toFixed(1)}%</td>

              </tr>

            ))}

          </tbody>

          <tfoot>
            <tr>
              <td>Total</td>
              <td>{summary.total_cells}</td>
              <td>{summary.accepted_cells}</td>
              <td>{summary.review_cells}</td>
              <td>{approved.length}</td>
              <td>{rejected.length}</td>
              <td>{pending.length}</td>
              <td>
                {summary.total_cells > 0 ? "100%" : "0%"}
              </td>
            </tr>
          </tfoot>

        </table>

      </div>

      {summary.total_cells === 0 && (
        <div className="pd-note">
          No detected cells are available for classification.
        </div>
      )}

      <div className="pd-note">
        Class percentages represent the distribution of AI
        predictions, not model accuracy. High-confidence
        predictions are not equivalent to human-approved
        annotations.
      </div>

    </section>
  );
}
