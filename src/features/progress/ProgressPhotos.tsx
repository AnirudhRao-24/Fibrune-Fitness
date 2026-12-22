import { useState } from "react";
import { type PanelProps as Props } from "../../app/panelTypes";
import { day } from "../../domain/tracking";

export function ProgressPhotos({ d, save, time }: Props) {
  const [date, pick] = useState(day(time)),
    [err, note] = useState(""),
    [a, first] = useState(""),
    [b, last] = useState("");
  const photos = d.photos || {},
    dates = Object.keys(photos).sort();
  async function add(file: File) {
    try {
      const img = await createImageBitmap(file),
        ratio = Math.min(1, 500 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = img.width * ratio;
      canvas.height = img.height * ratio;
      canvas
        .getContext("2d")!
        .drawImage(img, 0, 0, canvas.width, canvas.height);
      img.close();
      const data = canvas.toDataURL("image/jpeg", 0.72);
      if (data.length > 150000) throw Error();
      save({ photos: { ...photos, [date]: data } });
      last(date);
      note("");
    } catch {
      note("Try a smaller JPEG or PNG.");
    }
  }
  return (
    <>
      <p>
        Compare up to eight compressed photos. Photos are included in
        unencrypted backups. Guest photos clear on logout.
      </p>
      <input
        aria-label="Photo date"
        type="date"
        value={date}
        max={day(time)}
        onChange={(e) => pick(e.target.value)}
      />
      <input
        aria-label="Progress photo"
        disabled={
          !date || date > day(time) || (dates.length >= 8 && !photos[date])
        }
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file && (!photos[date] || confirm("Replace this date’s photo?")))
            add(file);
          e.target.value = "";
        }}
      />
      <p>{err}</p>
      <div className="photoGrid">
        {dates.length > 0 &&
          [photos[a] ? a : dates[0], photos[b] ? b : dates.at(-1)!]
            .slice(0, dates.length)
            .map((k, i) => {
              const entry = d.entries?.find((x) => x.day === k);
              return (
                <div key={i}>
                  <select
                    aria-label={i ? "After" : "Before"}
                    value={k}
                    onChange={(e) => (i ? last : first)(e.target.value)}
                  >
                    {dates.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                  {photos[k].startsWith("data:image/jpeg;base64,") && (
                    <img alt={"Progress " + k} src={photos[k]} />
                  )}
                  <p>
                    {entry?.weight ? entry.weight + " kg " : ""}
                    {entry?.waist ? "Waist " + entry.waist + " cm" : ""}
                  </p>
                  <button
                    onClick={() => {
                      if (confirm("Remove this photo?")) {
                        const next = { ...photos };
                        delete next[k];
                        save({ photos: next });
                      }
                    }}
                  >
                    Remove
                  </button>
                </div>
              );
            })}
      </div>
    </>
  );
}
