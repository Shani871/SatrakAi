import { useEffect, useRef, useState } from "react";
import {
  Image,
  Loader2,
  MessageSquareText,
  Mic,
  ShieldCheck,
  Square,
  Trash2,
  Upload,
  Volume2,
} from "lucide-react";
import type { DemoClipMeta, InputMode, PreferredLang } from "../../shared/types.ts";
import { SCAM_EXAMPLES } from "../../shared/examples.ts";
import { UI_COPY } from "../lib/i18n.ts";
import {
  blobToBase64,
  cleanMimeType,
  formatSeconds,
  pickRecorderMimeType,
} from "../lib/media.ts";

const MAX_RECORD_SECONDS = 30;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export interface SubmitPayload {
  inputType: InputMode;
  text: string;
  mediaBase64?: string;
  mediaMimeType?: string;
  snippet: string;
}

interface TriageFormProps {
  mode: InputMode;
  onModeChange: (mode: InputMode) => void;
  lang: PreferredLang;
  textValue: string;
  onTextChange: (value: string) => void;
  isBusy: boolean;
  busyLabel: string;
  onRecordingChange: (recording: boolean) => void;
  onSubmit: (payload: SubmitPayload) => void;
  onValidationError: (message: string) => void;
}

const EXAMPLE_SHORT_LABELS: Record<string, string> = {
  "digital-arrest": "Digital Arrest",
  "fake-kyc": "Fake KYC",
  "upi-refund": "UPI Scam",
  "genuine-alert": "Genuine Alert",
};

export function TriageForm({
  mode,
  onModeChange,
  lang,
  textValue,
  onTextChange,
  isBusy,
  busyLabel,
  onRecordingChange,
  onSubmit,
  onValidationError,
}: TriageFormProps) {
  const copy = UI_COPY[lang];

  // Audio recording state
  const [isRecording, setIsRecording] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(MAX_RECORD_SECONDS);
  const [audioLevels, setAudioLevels] = useState<number[]>(() => Array(18).fill(0.14));
  const [selectedAudioFile, setSelectedAudioFile] = useState<{
    name: string;
    blob: Blob;
    mimeType: string;
    previewUrl: string;
  } | null>(null);
  const [demoClips, setDemoClips] = useState<DemoClipMeta[]>([]);
  const [loadingClipId, setLoadingClipId] = useState<string | null>(null);

  // Screenshot state
  const [selectedImage, setSelectedImage] = useState<{
    name: string;
    file: File;
    mimeType: string;
    previewUrl: string;
  } | null>(null);
  const [imageNote, setImageNote] = useState("");

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const autoSubmitOnStopRef = useRef(true);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      cleanupMedia();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (selectedImage?.previewUrl) URL.revokeObjectURL(selectedImage.previewUrl);
    };
  }, [selectedImage]);

  useEffect(() => {
    return () => {
      if (selectedAudioFile?.previewUrl) URL.revokeObjectURL(selectedAudioFile.previewUrl);
    };
  }, [selectedAudioFile]);

  useEffect(() => {
    let active = true;
    fetch("/api/demo-clips")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.clips)) {
          setDemoClips(data.clips as DemoClipMeta[]);
        }
      })
      .catch(() => {
        // Ignore; user can still record or upload audio
      });
    return () => {
      active = false;
    };
  }, []);

  function cleanupMedia() {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }

  async function submitBlobAudio(blob: Blob, rawMime: string, label: string) {
    try {
      const base64 = await blobToBase64(blob);
      const mimeType = cleanMimeType(rawMime || blob.type, "audio/webm");
      onSubmit({
        inputType: "audio",
        text: "",
        mediaBase64: base64,
        mediaMimeType: mimeType,
        snippet: label,
      });
    } catch {
      onValidationError("Could not read the recorded audio. Please try again or paste text.");
    }
  }

  async function startRecording() {
    onValidationError("");
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      onValidationError(
        "Microphone recording is not available in this browser. Please upload a saved audio clip or paste text."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          analyser.getByteFrequencyData(dataArray);
          const bars: number[] = [];
          for (let i = 0; i < 18; i++) {
            const val = dataArray[i % dataArray.length] ?? 0;
            bars.push(Math.max(0.14, Math.min(1, val / 210)));
          }
          setAudioLevels(bars);
          rafRef.current = window.requestAnimationFrame(tick);
        };
        rafRef.current = window.requestAnimationFrame(tick);
      } catch {
        // Visualizer is optional
      }

      const preferredMime = pickRecorderMimeType();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      autoSubmitOnStopRef.current = true;
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const finalMime = recorder.mimeType || preferredMime || "audio/webm";
        const recordedBlob = new Blob(chunksRef.current, { type: finalMime });
        cleanupMedia();
        setIsRecording(false);
        onRecordingChange(false);
        setSecondsLeft(MAX_RECORD_SECONDS);
        setAudioLevels(Array(18).fill(0.14));

        if (autoSubmitOnStopRef.current && recordedBlob.size > 0) {
          const previewUrl = URL.createObjectURL(recordedBlob);
          setSelectedAudioFile({
            name: "Recorded call clip",
            blob: recordedBlob,
            mimeType: cleanMimeType(finalMime, "audio/webm"),
            previewUrl,
          });
          await submitBlobAudio(recordedBlob, finalMime, "Recorded call clip");
        }
      };

      recorder.start();
      setIsRecording(true);
      onRecordingChange(true);
      setSecondsLeft(MAX_RECORD_SECONDS);

      let remaining = MAX_RECORD_SECONDS;
      timerRef.current = window.setInterval(() => {
        remaining -= 1;
        setSecondsLeft(remaining);
        if (remaining <= 0) {
          stopRecording(true);
        }
      }, 1000);
    } catch {
      cleanupMedia();
      setIsRecording(false);
      onRecordingChange(false);
      onValidationError(
        "Microphone permission was denied. Allow microphone access to record, or upload a saved audio clip."
      );
    }
  }

  function stopRecording(shouldSubmit: boolean) {
    autoSubmitOnStopRef.current = shouldSubmit;
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    } else {
      cleanupMedia();
      setIsRecording(false);
      onRecordingChange(false);
    }
  }

  function handleAudioFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    onValidationError("");
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      onValidationError(
        "Audio file is larger than 10 MB. Please choose a shorter clip (under 30 seconds)."
      );
      return;
    }
    const mimeType = cleanMimeType(file.type, "audio/mpeg");
    const previewUrl = URL.createObjectURL(file);
    setSelectedAudioFile({
      name: file.name,
      blob: file,
      mimeType,
      previewUrl,
    });
  }

  async function loadDemoClip(clip: DemoClipMeta) {
    onValidationError("");
    setLoadingClipId(clip.id);
    try {
      const response = await fetch(`/api/demo-audio/${encodeURIComponent(clip.id)}`);
      if (!response.ok) {
        onValidationError("Could not load this sample call audio right now. Please try again.");
        setLoadingClipId(null);
        return;
      }
      const wavBlob = await response.blob();
      const previewUrl = URL.createObjectURL(wavBlob);
      setSelectedAudioFile({
        name: `Sample: ${clip.label}`,
        blob: wavBlob,
        mimeType: cleanMimeType(wavBlob.type, "audio/wav"),
        previewUrl,
      });
    } catch {
      onValidationError("Could not load sample call audio. Please check your connection.");
    } finally {
      setLoadingClipId(null);
    }
  }

  function handleImageFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    onValidationError("");
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      onValidationError("Please choose a valid image screenshot (PNG, JPG, WebP, or GIF).");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      onValidationError("Screenshot is larger than 10 MB. Please choose a smaller image.");
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    setSelectedImage({
      name: file.name,
      file,
      mimeType: cleanMimeType(file.type, "image/png"),
      previewUrl,
    });
  }

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    onValidationError("");

    if (mode === "text") {
      const trimmed = textValue.trim();
      if (!trimmed) {
        onValidationError("Please paste a suspicious message, link, or UPI ID first.");
        return;
      }
      onSubmit({
        inputType: "text",
        text: trimmed,
        snippet: trimmed.slice(0, 140),
      });
      return;
    }

    if (mode === "audio") {
      if (isRecording) {
        stopRecording(true);
        return;
      }
      if (!selectedAudioFile) {
        onValidationError("Tap Start Recording, upload an audio file, or pick a sample clip first.");
        return;
      }
      await submitBlobAudio(
        selectedAudioFile.blob,
        selectedAudioFile.mimeType,
        selectedAudioFile.name
      );
      return;
    }

    if (mode === "image") {
      if (!selectedImage) {
        onValidationError("Please choose a screenshot first.");
        return;
      }
      try {
        const base64 = await blobToBase64(selectedImage.file);
        onSubmit({
          inputType: "image",
          text: imageNote.trim(),
          mediaBase64: base64,
          mediaMimeType: selectedImage.mimeType,
          snippet: imageNote.trim().slice(0, 120) || selectedImage.name,
        });
      } catch {
        onValidationError("Could not read this screenshot. Please try another image.");
      }
    }
  }

  const tabs: Array<{ id: InputMode; label: string; icon: typeof Mic }> = [
    { id: "text", label: "Message & UPI", icon: MessageSquareText },
    { id: "image", label: "Screenshot", icon: Image },
    { id: "audio", label: "Record", icon: Mic },
  ];

  return (
    <div className="mx-auto w-full max-w-2xl rounded-xl border border-civic-border bg-civic-surface-lowest p-4 sm:p-6">
      {/* 3-tab horizontal switcher matching Stitch */}
      <div
        role="tablist"
        aria-label="Choose what to check"
        className="mb-4 grid grid-cols-3 gap-1 rounded-lg border border-civic-border bg-civic-surface-low p-1"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              disabled={isRecording || isBusy}
              onClick={() => {
                onValidationError("");
                onModeChange(tab.id);
              }}
              className={`flex min-h-[44px] items-center justify-center gap-2 rounded-md border px-2 py-2 text-xs sm:text-sm transition-colors whitespace-nowrap disabled:opacity-60 ${
                active
                  ? "border-civic-border bg-civic-surface-lowest font-bold text-civic-primary"
                  : "border-transparent font-medium text-civic-ink-muted hover:text-civic-ink"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      <form onSubmit={handleFormSubmit} className="flex flex-col gap-4">
        {mode === "text" && (
          <>
            <textarea
              id="satark-text-input"
              rows={4}
              value={textValue}
              onChange={(e) => onTextChange(e.target.value)}
              disabled={isBusy}
              placeholder="Paste your message, link or UPI..."
              aria-label="Suspicious message, link, or UPI ID"
              className="w-full resize-y rounded-lg border border-civic-border bg-civic-surface-lowest p-4 text-base leading-relaxed text-civic-ink placeholder:text-civic-outline disabled:bg-civic-surface-low"
            />

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-civic-ink-muted">
                Try an example:
              </span>
              {SCAM_EXAMPLES.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    onValidationError("");
                    onTextChange(ex.sampleText);
                  }}
                  className="min-h-[32px] rounded-full border border-civic-border bg-civic-surface-low px-3 text-xs font-bold text-civic-ink transition-colors hover:border-civic-primary hover:bg-civic-secondary-container/50 hover:text-civic-primary"
                >
                  {EXAMPLE_SHORT_LABELS[ex.id] || ex.label}
                </button>
              ))}
            </div>
          </>
        )}

        {mode === "image" && (
          <div className="flex flex-col gap-3">
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageFileChange}
              className="sr-only"
              aria-label={copy.uploadImageTitle}
            />

            {selectedImage ? (
              <div className="flex flex-col gap-3 rounded-lg border border-civic-border bg-civic-surface-low p-3">
                <img
                  src={selectedImage.previewUrl}
                  alt="Uploaded screenshot preview"
                  className="max-h-60 w-full rounded-md bg-civic-surface-lowest object-contain"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium text-civic-ink">
                    {selectedImage.name}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => imageInputRef.current?.click()}
                      className="min-h-[36px] rounded-lg border border-civic-border bg-civic-surface-lowest px-3 text-xs font-bold text-civic-primary hover:border-civic-primary"
                    >
                      Change
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setSelectedImage(null);
                        if (imageInputRef.current) imageInputRef.current.value = "";
                      }}
                      aria-label="Remove screenshot"
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-civic-border bg-civic-surface-lowest text-civic-ink-muted hover:text-civic-tertiary"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => imageInputRef.current?.click()}
                className="flex min-h-[168px] w-full flex-col items-center justify-center gap-2.5 rounded-lg border border-dashed border-civic-outline bg-civic-surface-low px-5 py-6 text-center transition-colors hover:border-civic-primary hover:bg-civic-secondary-container/25"
              >
                <Image className="h-8 w-8 text-civic-primary" aria-hidden="true" />
                <span className="font-display text-base font-bold text-civic-ink">
                  Tap to choose a screenshot
                </span>
                <span className="max-w-sm text-xs text-civic-ink-muted">
                  SMS, WhatsApp chat, QR code, or payment request (PNG, JPG, WebP up to 10 MB)
                </span>
              </button>
            )}

            <input
              type="text"
              value={imageNote}
              onChange={(e) => setImageNote(e.target.value)}
              disabled={isBusy}
              placeholder="Optional: add what the sender asked you to do"
              className="min-h-[44px] w-full rounded-lg border border-civic-border bg-civic-surface-lowest px-3.5 text-sm text-civic-ink placeholder:text-civic-outline"
            />
          </div>
        )}

        {mode === "audio" && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-civic-border bg-civic-surface-low px-4 py-6 text-center">
              {isRecording ? (
                <>
                  <div className="font-mono text-4xl font-semibold tracking-tight text-civic-tertiary-container tabular-nums">
                    {formatSeconds(secondsLeft)}
                  </div>
                  <div
                    aria-hidden="true"
                    className="flex h-10 items-end justify-center gap-1"
                  >
                    {audioLevels.map((lvl, idx) => (
                      <div
                        key={idx}
                        className="w-1.5 rounded-full bg-civic-tertiary-container transition-transform duration-75"
                        style={{
                          height: "40px",
                          transform: `scaleY(${lvl})`,
                          transformOrigin: "bottom",
                        }}
                      />
                    ))}
                  </div>
                  <p className="text-sm font-medium text-civic-ink">
                    {copy.statusRecording}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => stopRecording(true)}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-civic-tertiary-container px-5 text-sm font-bold text-white hover:bg-civic-tertiary"
                    >
                      <Square className="h-4 w-4 fill-current shrink-0" aria-hidden="true" />
                      <span>Stop &amp; Check Now</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => stopRecording(false)}
                      className="inline-flex min-h-[48px] items-center rounded-lg border border-civic-border bg-civic-surface-lowest px-4 text-sm font-bold text-civic-ink-muted hover:text-civic-ink"
                    >
                      Cancel
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={startRecording}
                    className="inline-flex min-h-[52px] items-center gap-2.5 rounded-lg bg-civic-tertiary-container px-6 text-base font-bold text-white transition-colors hover:bg-civic-tertiary disabled:opacity-60"
                  >
                    <Mic className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Start 30s Call Recording</span>
                  </button>
                  <p className="max-w-md text-xs leading-relaxed text-civic-ink-muted">
                    Put the phone on speaker near the microphone. Recording stops automatically at 30 seconds.
                  </p>
                </>
              )}
            </div>

            {!isRecording && (
              <>
                <input
                  ref={audioInputRef}
                  type="file"
                  accept="audio/*"
                  onChange={handleAudioFileChange}
                  className="sr-only"
                  aria-label="Upload a saved call recording"
                />
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => audioInputRef.current?.click()}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg border border-civic-border bg-civic-surface-lowest px-4 text-sm font-bold text-civic-ink transition-colors hover:border-civic-primary hover:text-civic-primary disabled:opacity-60"
                >
                  <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Or choose a saved call recording</span>
                </button>

                {demoClips.length > 0 && (
                  <div className="rounded-lg border border-civic-border bg-civic-surface-low p-3.5">
                    <p className="text-xs font-bold text-civic-ink">
                      Try a sample call recording
                    </p>
                    <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {demoClips.map((clip) => {
                        const isLoading = loadingClipId === clip.id;
                        const isSelected = selectedAudioFile?.name === `Sample: ${clip.label}`;
                        return (
                          <button
                            key={clip.id}
                            type="button"
                            disabled={isBusy || loadingClipId !== null}
                            onClick={() => loadDemoClip(clip)}
                            className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-colors disabled:opacity-60 ${
                              isSelected
                                ? "border-civic-primary bg-civic-primary text-white"
                                : "border-civic-border bg-civic-surface-lowest text-civic-ink hover:border-civic-primary hover:text-civic-primary"
                            }`}
                          >
                            {isLoading ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                            ) : (
                              <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            )}
                            <span className="truncate">{clip.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {selectedAudioFile && (
                  <div className="flex flex-col gap-2.5 rounded-lg border border-civic-border bg-civic-surface-low p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-bold text-civic-ink">
                        {selectedAudioFile.name}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedAudioFile(null);
                          if (audioInputRef.current) audioInputRef.current.value = "";
                        }}
                        aria-label="Remove audio file"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-civic-ink-muted hover:bg-civic-surface-lowest hover:text-civic-tertiary"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <audio controls src={selectedAudioFile.previewUrl} className="w-full" />
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {!(mode === "audio" && isRecording) && (
          <button
            type="submit"
            disabled={isBusy}
            className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-lg bg-civic-primary px-6 font-display text-base font-bold text-white transition-colors hover:bg-civic-primary-hover disabled:cursor-not-allowed disabled:opacity-75"
          >
            {isBusy ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin shrink-0" aria-hidden="true" />
                <span>{busyLabel || "Checking for scam patterns..."}</span>
              </>
            ) : (
              <>
                <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Check for Scam</span>
              </>
            )}
          </button>
        )}
      </form>
    </div>
  );
}
