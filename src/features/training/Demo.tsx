import { Image as Photo } from "lucide-react";
import { useState } from "react";
import demos from "../../../assets/data/demos.json";
import { type Exercise } from "../../domain/engine";

export function Demo({ ex }: { ex: Exercise }) {
  const images = Object.hasOwn(demos, ex.name)
    ? (demos as Record<string, string[]>)[ex.name]
    : undefined;
  const [show, set] = useState(false),
    [fail, error] = useState(false);
  return (
    <div className="demo">
      {images && !show && (
        <button onClick={() => set(true)}>
          <Photo /> Show demonstration · online
        </button>
      )}
      {show && !fail && images && (
        <div className="frames">
          {images.map((path, i) => (
            <figure key={path}>
              <img
                alt={ex.name + " position " + (i + 1)}
                referrerPolicy="no-referrer"
                onError={() => error(true)}
                src={
                  "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/" +
                  path
                }
              />
              <figcaption>Position {i + 1}</figcaption>
            </figure>
          ))}
        </div>
      )}
      {show && (
        <small>
          {fail
            ? "Images unavailable. Use the movement cues below."
            : "Exercise demonstration"}
        </small>
      )}
      <ol>
        {ex.cues.split(/(?<=\.)\s+/).map((step, i) => (
          <li key={i}>{step}</li>
        ))}
      </ol>
      {ex.secondaryMuscles.length > 0 && (
        <p>Also works · {ex.secondaryMuscles.join(", ")}</p>
      )}
    </div>
  );
}
