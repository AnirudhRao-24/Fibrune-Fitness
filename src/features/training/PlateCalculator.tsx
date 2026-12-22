import { useState } from "react";
import { type PanelProps as Props } from "../../app/panelTypes";
import { plates } from "../../domain/planning";
import { round } from "../../shared/format";

export function PlateCalculator({ d }: Props) {
  const imp = d.p.units === "Imperial",
    unit = imp ? "lb" : "kg";
  const [weight, set] = useState(""),
    [bar, change] = useState(imp ? "45" : "20");
  const { each, left } = plates(+weight, +bar, imp);
  return (
    <>
      <div className="sRow">
        <label>
          Total {unit}
          <input
            type="number"
            min="0"
            max="1500"
            value={weight}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <label>
          Bar {unit}
          <input
            type="number"
            min="0"
            value={bar}
            onChange={(e) => change(e.target.value)}
          />
        </label>
      </div>
      {!weight || !bar || +bar < 0 || +weight < +bar || +weight > 1500 ? (
        <p>Enter a total including the bar, up to 1,500 {unit}.</p>
      ) : (
        <>
          <svg
            viewBox="0 0 340 118"
            role="img"
            aria-label="Symmetrical barbell"
          >
            <rect x="4" y="55" width="332" height="8" rx="4" fill="#849188" />
            {[-1, 1].map((sign) => (
              <g
                key={sign}
                transform={"translate(170 59) scale(" + sign + " 1)"}
              >
                {each.map((v, i) => {
                  const width = Math.min(19, 110 / each.length),
                    height = 36 + (64 * v) / (imp ? 45 : 25);
                  return (
                    <rect
                      key={i}
                      x={47 + width * i}
                      y={-height / 2}
                      width={width * 0.9}
                      height={height}
                      rx={width * 0.18}
                      fill={["#bafa61", "#93cbff", "#ebba67"][i % 3]}
                    />
                  );
                })}
              </g>
            ))}
          </svg>
          <h3>
            Each side · {round(each.reduce((a, b) => a + b, 0) * 100) / 100}{" "}
            {unit}
          </h3>
          <p>{each.join(" + ") || "Empty bar"}</p>
          {left > 0 && (
            <p>
              Short by {round(left * 200) / 100} {unit} total using standard
              plates.
            </p>
          )}
        </>
      )}
    </>
  );
}
