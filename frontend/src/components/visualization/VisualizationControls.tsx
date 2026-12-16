
import { useId } from "react";

import type {
  AnalysisModule,
  VisualizationSettings,
} from "../../types/results";

import {
  DEFAULT_VISUALIZATION_SETTINGS,
} from "../../types/results";

import "./VisualizationControls.css";


interface VisualizationControlsProps {

  module: AnalysisModule;

  settings: VisualizationSettings;

  onChange: (
    settings: VisualizationSettings
  ) => void;

  disabled?: boolean;

  minimumConfidence?: number;

  supportsMasks?: boolean;

}


export default function VisualizationControls({

  module,
  settings,
  onChange,
  disabled = false,
  minimumConfidence = 0,
  supportsMasks,

}: VisualizationControlsProps) {


  const controlId = useId();


  const hasMasks = supportsMasks ?? (

    module === "Segmentation" ||
    module === "Auto Annotation"

  );


  const hasSpatialOverlay =
    module !== "Classification";


  const minConfidence = Number.isFinite(
    minimumConfidence
  )

    ? Math.max(
        0,
        Math.min(1, minimumConfidence)
      )

    : 0;


  const updateSetting = <
    K extends keyof VisualizationSettings,
  >(
    key: K,
    value: VisualizationSettings[K]
  ) => {

    onChange({

      ...settings,

      [key]: value,

    });

  };


  const resetSettings = () => {

    onChange({

      ...DEFAULT_VISUALIZATION_SETTINGS,

      confidenceThreshold: Math.max(

        DEFAULT_VISUALIZATION_SETTINGS
          .confidenceThreshold,

        minConfidence

      ),

    });

  };


  return (

    <section className="visualization-controls">


      <div className="visualization-controls-header">

        <div>

          <h3>Visualization Controls</h3>

          <p>
            Customize how analysis results
            are displayed.
          </p>

        </div>


        <span className="visualization-module">

          {module}

        </span>

      </div>


      <fieldset
        className="visualization-fieldset"
        disabled={disabled}
      >


        {hasSpatialOverlay && (

          <div className="visualization-section">

            <h4>Display Options</h4>


            <div className="visualization-option-grid">


              <label className="visualization-option">

                <input
                  type="checkbox"
                  checked={settings.showBoundingBoxes}
                  onChange={(event) =>

                    updateSetting(
                      "showBoundingBoxes",
                      event.target.checked
                    )

                  }
                />

                <span>Bounding Boxes</span>

              </label>


              {hasMasks && (

                <label className="visualization-option">

                  <input
                    type="checkbox"
                    checked={settings.showMasks}
                    onChange={(event) =>

                      updateSetting(
                        "showMasks",
                        event.target.checked
                      )

                    }
                  />

                  <span>Polygon Masks</span>

                </label>

              )}


              <label className="visualization-option">

                <input
                  type="checkbox"
                  checked={settings.showLabels}
                  onChange={(event) =>

                    updateSetting(
                      "showLabels",
                      event.target.checked
                    )

                  }
                />

                <span>Class Labels</span>

              </label>


              <label className="visualization-option">

                <input
                  type="checkbox"
                  checked={settings.showConfidence}
                  onChange={(event) =>

                    updateSetting(
                      "showConfidence",
                      event.target.checked
                    )

                  }
                />

                <span>Confidence Scores</span>

              </label>


            </div>

          </div>

        )}


        {hasSpatialOverlay && hasMasks && (

          <div className="visualization-section">


            <div className="visualization-slider-header">

              <label htmlFor={`${controlId}-opacity`}>

                Mask Opacity

              </label>


              <strong>

                {(settings.maskOpacity * 100)
                  .toFixed(0)}%

              </strong>

            </div>


            <input
              id={`${controlId}-opacity`}
              className="visualization-slider"
              type="range"
              min={0}
              max={100}
              step={5}
              value={settings.maskOpacity * 100}
              disabled={!settings.showMasks}
              onChange={(event) =>

                updateSetting(

                  "maskOpacity",

                  Number(event.target.value) / 100

                )

              }
            />


            <div className="visualization-slider-scale">

              <span>Transparent</span>

              <span>Opaque</span>

            </div>


            <p className="visualization-help">

              Adjust mask transparency to
              inspect the original cell morphology.

            </p>

          </div>

        )}


        <div className="visualization-section">


          <div className="visualization-slider-header">

            <label htmlFor={`${controlId}-confidence`}>

              Display Confidence Threshold

            </label>


            <strong>

              {(settings.confidenceThreshold * 100)
                .toFixed(1)}%

            </strong>

          </div>


          <input
            id={`${controlId}-confidence`}
            className="visualization-slider"
            type="range"
            min={minConfidence * 100}
            max={100}
            step="any"
            value={Math.max(

              minConfidence * 100,

              settings.confidenceThreshold * 100

            )}
            onChange={(event) =>

              updateSetting(

                "confidenceThreshold",

                Number(event.target.value) / 100

              )

            }
          />


          <div className="visualization-slider-scale">

            <span>

              {(minConfidence * 100).toFixed(1)}%

            </span>

            <span>100%</span>

          </div>


          <p className="visualization-help">

            {module === "Classification"

              ? "Set the confidence required to accept the displayed prediction."

              : "Show only returned predictions that meet the selected confidence threshold."

            }

          </p>


          {minConfidence > 0 && (

            <p className="visualization-help">

              Minimum available threshold:{" "}

              {(minConfidence * 100).toFixed(1)}%.

              Lower-confidence predictions may
              have been removed during inference.

            </p>

          )}


        </div>


        <button
          type="button"
          className="visualization-reset-button"
          onClick={resetSettings}
        >

          Reset to Default

        </button>


      </fieldset>


      <div className="visualization-controls-note">

        Display settings do not modify the
        original image or rerun the AI model.

      </div>


    </section>

  );

}
