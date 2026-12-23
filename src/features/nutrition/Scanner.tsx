import {
  BinaryBitmap,
  HybridBinarizer,
  MultiFormatOneDReader,
  RGBLuminanceSource,
} from "@zxing/library";
import { Camera } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { type Data } from "../../app/data";
import { food, type Food } from "../../domain/engine";
import { validBarcode } from "../../domain/tracking";
import { acceptedImageTypes, decodeJournalImage } from "../../shared/images";
import { maxNameLength } from "../../storage/journalInput";

type Save = (v: Partial<Data>) => void;
function decode(source: CanvasImageSource, width: number, height: number) {
  const c = document.createElement("canvas"),
    scale = Math.min(1, 1500 / Math.max(width, height));
  c.width = Math.round(width * scale);
  c.height = Math.round(height * scale);
  const ctx = c.getContext("2d")!;
  ctx.drawImage(source, 0, 0, c.width, c.height);
  const data = ctx.getImageData(0, 0, c.width, c.height).data,
    gray = new Uint8ClampedArray(data.length / 4);
  for (let i = 0; i < gray.length; i++)
    gray[i] = (data[4 * i] + 2 * data[4 * i + 1] + data[4 * i + 2]) / 4;
  return new MultiFormatOneDReader()
    .decode(
      new BinaryBitmap(
        new HybridBinarizer(new RGBLuminanceSource(gray, c.width, c.height)),
      ),
    )
    .getText();
}
export function Scanner({
  d,
  save,
  add,
}: {
  d: Data;
  save: Save;
  add: (f: Food) => void;
}) {
  const [code, set] = useState(""),
    [message, note] = useState(""),
    [live, camera] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  function found(value: string) {
    set(value);
    camera(false);
    note("");
  }
  useEffect(() => {
    if (!live) return;
    let closed = false,
      id = 0,
      stream: MediaStream | undefined;
    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (closed) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        if (closed) return;
        id = window.setInterval(() => {
          try {
            const result = decode(v, v.videoWidth, v.videoHeight);
            if (validBarcode(result)) found(result);
          } catch {}
        }, 450);
      } catch {
        if (!closed) {
          camera(false);
          note("Camera unavailable. Choose a photo or enter the digits.");
        }
      }
    }
    start();
    return () => {
      closed = true;
      clearInterval(id);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [live]);
  const known = d.codes?.[code];
  return (
    <>
      <p>
        Center a horizontal EAN or UPC barcode. Photos stay on this device. Save
        the nutrition label once to reuse it on future scans.
      </p>
      <div className="row">
        <button
          onClick={() => {
            note("");
            camera(!live);
          }}
        >
          <Camera />
          {live ? "Stop camera" : "Start camera"}
        </button>
        <label className="upload">
          Scan photo
          <input
            aria-label="Scan photo"
            type="file"
            accept={acceptedImageTypes}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              e.target.value = "";
              try {
                const image = await decodeJournalImage(file);
                try {
                  found(decode(image, image.width, image.height));
                } finally {
                  image.close();
                }
              } catch {
                note(
                  "Could not read this photo. Try better light or enter the digits.",
                );
              }
            }}
          />
        </label>
      </div>
      {live && <video muted playsInline ref={video} />}
      <p role="status">{message}</p>
      <label>
        Barcode
        <input
          inputMode="numeric"
          placeholder="Enter printed digits"
          value={code}
          onChange={(e) => set(e.target.value.replace(/\D/g, "").slice(0, 14))}
        />
      </label>
      {code && !validBarcode(code) && <p>Check the length and final digit.</p>}
      {validBarcode(code) &&
        (known ? (
          <>
            <p>
              {known.name} · {known.kcal} kcal per 100 g
            </p>
            <button className="primary" onClick={() => add(known)}>
              Add to meal
            </button>
          </>
        ) : (
          <form
            key={code}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget),
                name = String(f.get("name")).trim();
              if (!name || name.length > maxNameLength) return;
              const item = food(
                name,
                Number(f.get("kcal")),
                Number(f.get("protein")),
                Number(f.get("carbs")),
                Number(f.get("fat")),
                Number(f.get("fiber")),
              );
              save({
                codes: { ...d.codes, [code]: item },
                extra: [...d.extra, item],
              });
              add(item);
            }}
          >
            <h3>New label · per 100 g</h3>
            <input required name="name" placeholder="Brand and product" maxLength={maxNameLength} />
            <div className="grid">
              {["kcal", "protein", "carbs", "fat", "fiber"].map((k) => (
                <label key={k}>
                  {k}
                  {k !== "kcal" ? " (g)" : ""}
                  <input
                    required
                    name={k}
                    min={0}
                    max={k === "kcal" ? 1000 : 100}
                    step="any"
                    type="number"
                  />
                </label>
              ))}
            </div>
            <button className="primary">Save barcode and add</button>
          </form>
        ))}
    </>
  );
}
