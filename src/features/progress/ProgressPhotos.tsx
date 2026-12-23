import { Dropdown } from "../../components/Dropdown";
import { useActionDialog } from "../../components/ActionDialog";
import { useState } from "react";
import { type PanelProps as Props } from "../../app/panelTypes";
import { day } from "../../domain/tracking";
import { formatMeasurement, weightFactor, weightUnit } from "../../shared/format";
import { entryFactor } from "../journal/entries";
import { acceptedImageTypes, decodeJournalImage } from "../../shared/images";

export function ProgressPhotos({ d, save, time }: Props) {
  const { ask } = useActionDialog();
  const [date, pick] = useState(day(time)),
    [err, note] = useState(""),
    [a, first] = useState(""),
    [b, last] = useState("");
  const photos = d.photos || {},
    dates = Object.keys(photos).sort();
  async function add(file: File) {
    try {
      const img = await decodeJournalImage(file),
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
      note("Try a smaller JPEG, PNG or WebP.");
    }
  }
  return (
    <>
      <p>
        Compare up to eight compressed photos. Photos are included in
        unencrypted backups.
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
        accept={acceptedImageTypes}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file && (!photos[date] || await ask({ title: "Replace this date’s photo?", label: "Replace photo" })))
            await add(file);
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
                  <Dropdown
                    aria-label={i ? "After" : "Before"}
                    value={k}
                    onChange={(e) => (i ? last : first)(e.target.value)}
                  >
                    {dates.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </Dropdown>
                  {photos[k].startsWith("data:image/jpeg;base64,") && (
                    <img alt={"Progress " + k} src={photos[k]} />
                  )}
                  <p>
                    {entry?.weight ? formatMeasurement(entry.weight * weightFactor(d.p.units)) + " " + weightUnit(d.p.units) + " " : ""}
                    {entry?.waist ? "Waist " + formatMeasurement(entry.waist * entryFactor("waist", d.p.units)) + (d.p.units === "Imperial" ? " in" : " cm") : ""}
                  </p>
                  <button
                    onClick={async () => {
                      if (await ask({ title: "Remove this photo?", label: "Remove photo" })) {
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
