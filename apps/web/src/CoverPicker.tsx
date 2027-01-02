import { useEffect, useRef, useState } from "react";
import { Upload } from "lucide-react";
import { prepareCover, validateCover } from "./coverPreparation";
import { api, ApiError } from "../../../packages/api-client/src/client";
import type { components } from "../../../packages/api-client/src/schema";
import {
  Button,
  ErrorPanel,
  Field,
  Notice,
  photos,
} from "../../../packages/ui/src";

type Intent = components["schemas"]["CoverUploadIntent"];
export type UploadedCover = components["schemas"]["CoverView"];

function sendFile(
  intent: Intent,
  file: File,
  signal: AbortSignal,
  progress: (percent: number) => void,
) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const body = new FormData();
    Object.entries(intent.parameters).forEach(([key, value]) =>
      body.append(key, value),
    );
    body.append("file", file);
    const abort = () => xhr.abort();
    const clean = () => signal.removeEventListener("abort", abort);
    xhr.open("POST", intent.upload_url);
    xhr.timeout = 120_000;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) progress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      clean();
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(
            new Error(
              "The photo upload did not finish. Retry to check its status and continue.",
            ),
          );
    };
    xhr.onerror = xhr.ontimeout = () => {
      clean();
      reject(
        new Error(
          "Connection interrupted. Retry the photo upload when you’re connected.",
        ),
      );
    };
    xhr.onabort = () => {
      clean();
      reject(new DOMException("Cancelled", "AbortError"));
    };
    signal.addEventListener("abort", abort, { once: true });
    if (signal.aborted) {
      clean();
      reject(new DOMException("Cancelled", "AbortError"));
      return;
    }
    xhr.send(body);
  });
}

export function CoverPicker({
  eventId,
  selected,
  uploaded,
  focalX,
  focalY,
  onSelect,
  onBusy,
}: {
  eventId?: string;
  selected: string;
  uploaded?: Pick<UploadedCover, "asset_id" | "cover_url">;
  focalX: number;
  focalY: number;
  onSelect: (id: string, cover?: UploadedCover) => void;
  onBusy: (busy: boolean) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState("");
  const [preparing, setPreparing] = useState(false);
  const [percent, setPercent] = useState(0);
  const [error, setError] = useState<unknown>(null);
  const [latest, setLatest] = useState<UploadedCover>();
  const controller = useRef<AbortController | null>(null);
  const intent = useRef<Intent | null>(null);
  const attempted = useRef(false);
  const key = useRef("");
  const selection = useRef(0);
  useEffect(
    () => () => {
      selection.current++;
      controller.current?.abort();
    },
    [],
  );
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  async function choose(source: File | undefined) {
    if (!source || busy) return;
    const generation = ++selection.current;
    setError(null);
    setPhase("");
    setFile(null);
    setPreview("");
    intent.current = null;
    attempted.current = false;
    key.current = crypto.randomUUID();
    try {
      validateCover(source);
    } catch (error) {
      setError(error);
      return;
    }
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    setPreparing(true);
    onBusy(true);
    setPercent(0);
    setPhase("Preparing your photo...");
    try {
      const prepared = await prepareCover(source, abort.signal);
      if (generation !== selection.current || abort.signal.aborted) return;
      setFile(prepared);
      setPreview(URL.createObjectURL(prepared));
      const saved = Math.round((1 - prepared.size / source.size) * 100);
      setPhase(
        saved > 0
          ? `Photo ready. ${saved}% smaller for upload. Your original stays on your device.`
          : "Photo ready to upload. Your original stays on your device.",
      );
    } catch (error) {
      if (generation !== selection.current) return;
      if (abort.signal.aborted)
        setPhase(
          "Photo preparation cancelled. Your previous cover is still selected.",
        );
      else {
        setError(error);
        setPhase("");
      }
    } finally {
      if (generation === selection.current) {
        setBusy(false);
        setPreparing(false);
        onBusy(false);
      }
    }
  }
  async function upload() {
    if (!file || busy) return;
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    onBusy(true);
    setError(null);
    setPercent(0);
    const complete = () =>
      api<UploadedCover>(
        `/media/covers/${intent.current!.asset_id}/complete`,
        "POST",
        undefined,
        undefined,
        abort.signal,
      );
    try {
      setPhase("Preparing your photo…");
      if (!intent.current)
        intent.current = await api<Intent>(
          "/media/covers/upload-intents",
          "POST",
          { event_id: eventId || null },
          key.current,
          abort.signal,
        );
      let ready: UploadedCover | undefined;
      if (attempted.current) {
        setPhase("Checking the previous upload…");
        try {
          ready = await complete();
        } catch (error) {
          if (
            !(error instanceof ApiError) ||
            error.code !== "COVER_VERIFY_FAILED"
          )
            throw error;
        }
      }
      if (!ready) {
        attempted.current = true;
        setPhase("Uploading your photo…");
        try {
          await sendFile(intent.current, file, abort.signal, setPercent);
        } catch (uploadError) {
          if (abort.signal.aborted) throw uploadError;
          // A lost response can mean the original upload already succeeded.
          try {
            ready = await complete();
          } catch {
            throw uploadError;
          }
        }
        if (!ready) {
          setPhase("Checking your photo…");
          ready = await complete();
        }
      }
      setLatest(ready);
      onSelect(ready.asset_id, ready);
      setPhase("Photo uploaded. Save your draft to keep this cover.");
      setFile(null);
      setPreview("");
    } catch (error) {
      if (abort.signal.aborted)
        setPhase("Upload cancelled. Your previous cover is still selected.");
      else {
        setError(error);
        setPhase("");
      }
      if (error instanceof ApiError && error.code === "COVER_UPLOAD_EXPIRED") {
        intent.current = null;
        attempted.current = false;
        key.current = crypto.randomUUID();
      }
    } finally {
      setBusy(false);
      onBusy(false);
    }
  }
  const own = latest || uploaded;
  const currentSrc =
    preview ||
    (selected.startsWith("photo")
      ? photos[Number(selected.slice(-1))]
      : own?.cover_url);
  return (
    <section className="cover-picker" aria-label="Gathering cover">
      <div className="cover-grid">
        {photos.map((src, i) => (
          <button
            type="button"
            key={src}
            disabled={busy}
            className={selected === `photo${i}` ? "selected" : ""}
            aria-label={`Choose curated cover ${i + 1}`}
            aria-pressed={selected === `photo${i}`}
            onClick={() => onSelect(`photo${i}`)}
          >
            <img
              src={src}
              alt=""
              loading="lazy"
              width={800}
              height={533}
              decoding="async"
            />
          </button>
        ))}
        {own && (
          <button
            type="button"
            disabled={busy}
            className={selected === own.asset_id ? "selected" : ""}
            aria-pressed={selected === own.asset_id}
            onClick={() => onSelect(own.asset_id, latest)}
          >
            Use my uploaded photo
          </button>
        )}
      </div>
      <Field
        label="Add a cover from your device"
        hint="JPEG, PNG or WebP · up to 8 MB. Use a photo you have permission to share publicly."
      >
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={busy}
          onChange={(e) => {
            void choose(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </Field>
      {currentSrc && (
        <figure className="cover-preview">
          <img
            src={currentSrc}
            alt="Cover crop preview"
            style={{ objectPosition: `${focalX * 100}% ${focalY * 100}%` }}
          />
          <figcaption>3:2 preview · adjust the focal point below.</figcaption>
        </figure>
      )}
      {file && (
        <div className="cluster">
          <Button type="button" disabled={busy} onClick={() => void upload()}>
            <Upload size={18} />
            {attempted.current ? "Retry photo upload" : "Upload this photo"}
          </Button>
        </div>
      )}
      {busy && (
        <Button
          type="button"
          variant="quiet"
          onClick={() => controller.current?.abort()}
        >
          {preparing ? "Cancel preparation" : "Cancel upload"}
        </Button>
      )}
      {busy && !preparing && (
        <progress
          max="100"
          value={percent}
          aria-label="Photo upload progress"
        />
      )}
      {phase && (
        <Notice>
          {phase}
          {busy && percent > 0 ? ` ${percent}%` : ""}
        </Notice>
      )}
      {error != null && <ErrorPanel error={error} />}
    </section>
  );
}
