
import type {
  DetectionResult,
} from "../../types/results";

import {
  getClassColor,
} from "./DetectionOverlay";

import "./CellStatistics.css";





interface CellStatisticsProps {
  result: DetectionResult;
  confidenceThreshold?: number;
}


export default function CellStatistics({
  result,
  confidenceThreshold = 0.20,
}: CellStatisticsProps) {

  const detections = result.detections.filter(
    (detection) =>
      Number.isFinite(detection.confidence) &&
      detection.confidence >= confidenceThreshold &&
      detection.confidence <= 1
  );

  const totalCells = detections.length;

  const CELL_CLASSES = Array.from(new Set([
    ...Object.keys(result.class_counts),
    ...result.detections.map(item => item.class_name)
  ]));

  if (CELL_CLASSES.length === 0) {
    CELL_CLASSES.push("Cell");
  }

  const classCounts = new Map<string, number>();

  CELL_CLASSES.forEach((className) => {
    classCounts.set(className, 0);
  });


  detections.forEach((detection) => {

    const originalName =
      detection.class_name.trim();

    const standardName = CELL_CLASSES.find(
      (name) =>
        name.toLowerCase() ===
        originalName.toLowerCase()
    );

    const className =
      standardName ?? originalName;

    classCounts.set(
      className,
      (classCounts.get(className) ?? 0) + 1
    );

  });


  const statistics = Array.from(
    classCounts.entries()
  ).map(([className, count]) => ({

    className,

    count,

    percentage:
      totalCells > 0
        ? (count / totalCells) * 100
        : 0,

    color: getClassColor(className),

  }));


  const detectedClasses = statistics.filter(
    (item) => item.count > 0
  ).length;


  const meanConfidence =
    totalCells > 0

      ? detections.reduce(
          (sum, detection) =>
            sum + detection.confidence,
          0
        ) / totalCells

      : null;


  const highestConfidence =
    totalCells > 0

      ? detections.reduce(
          (highest, detection) =>
            Math.max(
              highest,
              detection.confidence
            ),
          0
        )

      : null;


  const sortedStatistics = [
    ...statistics,
  ].sort(
    (a, b) => b.count - a.count
  );


  const formatConfidence = (
    value: number | null
  ) => {

    return value === null
      ? "N/A"
      : `${(value * 100).toFixed(2)}%`;

  };


  return (

    <section className="cell-statistics">

      <div className="cell-statistics-header">

        <h3>Cell Detection Statistics</h3>

        <p>
          Cell counts and distribution from
          filtered detection results.
        </p>

      </div>


      <div className="cell-statistics-grid">

        <div className="cell-stat-card">

          <span>Detected Cells</span>

          <strong>{totalCells}</strong>

          <small>
            Above confidence threshold
          </small>

        </div>


        <div className="cell-stat-card">

          <span>Detected Classes</span>

          <strong>
            {detectedClasses}
          </strong>

          <small>
            {CELL_CLASSES.length} reported class(es)
          </small>

        </div>


        <div className="cell-stat-card">

          <span>Mean Confidence</span>

          <strong>
            {formatConfidence(meanConfidence)}
          </strong>

          <small>
            Average detection confidence
          </small>

        </div>


        <div className="cell-stat-card">

          <span>Highest Confidence</span>

          <strong>
            {formatConfidence(highestConfidence)}
          </strong>

          <small>
            Maximum detection confidence
          </small>

        </div>

      </div>


      <div className="cell-statistics-section">

        <h4>Cell Distribution</h4>

        {totalCells === 0 ? (

          <div className="cell-statistics-empty">

            No cells detected above the
            selected confidence threshold.

          </div>

        ) : (

          <div className="cell-distribution">

            {sortedStatistics
              .filter((item) => item.count > 0)
              .map((item) => (

                <div
                  className="cell-distribution-item"
                  key={item.className}
                >

                  <div className="cell-distribution-label">

                    <span
                      className="cell-color-dot"
                      style={{
                        backgroundColor: item.color,
                      }}
                    />

                    <span className="cell-class-name">
                      {item.className}
                    </span>

                    <strong>{item.count}</strong>

                    <span className="cell-percentage">

                      {item.percentage.toFixed(1)}%

                    </span>

                  </div>


                  <div className="cell-distribution-track">

                    <div
                      className="cell-distribution-bar"
                      style={{
                        width: `${item.percentage}%`,
                        backgroundColor: item.color,
                      }}
                    />

                  </div>

                </div>

              ))}

          </div>

        )}

      </div>


      <div className="cell-statistics-section">

        <h4>Detailed Cell Count</h4>

        <div className="cell-table-wrapper">

          <table className="cell-count-table">

            <thead>

              <tr>
                <th>Cell Type</th>
                <th>Count</th>
                <th>Percentage</th>
              </tr>

            </thead>

            <tbody>

              {statistics.map((item) => (

                <tr key={item.className}>

                  <td>

                    <div className="cell-table-class">

                      <span
                        className="cell-color-dot"
                        style={{
                          backgroundColor: item.color,
                        }}
                      />

                      {item.className}

                    </div>

                  </td>

                  <td>{item.count}</td>

                  <td>
                    {item.percentage.toFixed(2)}%
                  </td>

                </tr>

              ))}

            </tbody>


            <tfoot>

              <tr>

                <td>Total</td>

                <td>{totalCells}</td>

                <td>
                  {totalCells > 0
                    ? "100.00%"
                    : "0.00%"}
                </td>

              </tr>

            </tfoot>

          </table>

        </div>

      </div>


      <div className="cell-statistics-note">

        Display confidence threshold:{" "}

        <strong>
          {(confidenceThreshold * 100).toFixed(0)}%
        </strong>

        {" | "}

        Showing {totalCells} of{" "}
        {result.total_cells} detections.

        <br />

        For research use only.
        Counts represent detected objects,
        not clinical blood count measurements.

      </div>

    </section>

  );

}
