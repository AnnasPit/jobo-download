import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { decodeJoin, decodePerson, encodeJoin, encodePerson, type QrPerson } from "@/lib/jobo/qr";

type Props = {
  person: QrPerson;
  selfId: string;
  onClose: () => void;
  onFollow: (person: QrPerson) => void;
  onChallenge: (person: QrPerson) => void;
  canChallenge: boolean;
};

export function JoinSheet({
  matchId,
  onClose,
  onJoin,
}: {
  matchId: number;
  onClose: () => void;
  onJoin: (id: number) => void;
}) {
  const [scan, setScan] = useState(false);
  const [paste, setPaste] = useState("");
  const [error, setError] = useState("");
  const code = encodeJoin(matchId);

  function take(raw: string) {
    const id = decodeJoin(raw);
    if (!id) {
      setError("Das ist kein Beitrittscode.");
      return;
    }
    setError("");
    onJoin(id);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-bg/80">
      <div className="max-h-[86vh] w-full max-w-md space-y-3 overflow-y-auto rounded-t-card bg-surface p-4 pb-8">
        <div className="flex items-center justify-between">
          <p className="font-display text-xl">Beitreten</p>
          <button type="button" onClick={onClose} className="h-11 px-3 text-sm text-muted">Schließen</button>
        </div>
        <div className="grid place-items-center rounded-card bg-bg py-4">
          <QrMark text={code} />
          <p className="mt-2 text-sm text-muted">Wer den Code scannt, tritt diesem Spiel bei.</p>
        </div>
        {scan ? <Scanner onRead={take} onFail={setError} /> : (
          <button type="button" className="h-12 w-full rounded-card bg-bg text-sm" onClick={() => { setError(""); setScan(true); }}>
            Kamera
          </button>
        )}
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            take(paste);
          }}
        >
          <input className="field" value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="Beitrittscode einfügen" />
          <button type="submit" className="h-12 rounded-card bg-bg px-4 text-sm">Beitreten</button>
        </form>
        {error ? <p className="text-sm text-line">{error}</p> : null}
      </div>
    </div>
  );
}

export function QrSheet({ person, selfId, onClose, onFollow, onChallenge, canChallenge }: Props) {
  const [found, setFound] = useState<QrPerson | null>(person);
  const [scan, setScan] = useState(false);
  const [paste, setPaste] = useState("");
  const [error, setError] = useState("");
  const code = encodePerson(found?.id ?? person.id, found?.name ?? person.name);

  function take(raw: string) {
    const next = decodePerson(raw);
    if (!next) {
      setError("Das ist kein JoBo-Code.");
      return;
    }
    setError("");
    setFound(next);
    setScan(false);
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-bg/80">
      <div className="max-h-[86vh] w-full max-w-md space-y-3 overflow-y-auto rounded-t-card bg-surface p-4 pb-8">
        <div className="flex items-center justify-between">
          <p className="font-display text-xl">{found?.name ?? "QR"}</p>
          <button type="button" onClick={onClose} className="h-11 px-3 text-sm text-muted">Schließen</button>
        </div>
        <div className="grid place-items-center rounded-card bg-bg py-4">
          <QrMark text={code} />
          <p className="mt-2 text-sm text-muted">Zeigen oder scannen</p>
        </div>
        {found && found.id !== selfId ? (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="h-12 rounded-card bg-line font-medium text-bg" onClick={() => onFollow(found)}>
              Folgen
            </button>
            <button
              type="button"
              disabled={!canChallenge}
              className="h-12 rounded-card bg-bg text-sm disabled:opacity-40"
              onClick={() => canChallenge && onChallenge(found)}
            >
              {canChallenge ? "Herausfordern" : "Erst einchecken"}
            </button>
          </div>
        ) : (
          <p className="text-sm text-muted">Dein Code. Wer ihn scannt, kann dir folgen oder dich herausfordern.</p>
        )}
        {scan ? <Scanner onRead={take} onFail={setError} /> : (
          <button type="button" className="h-12 w-full rounded-card bg-bg text-sm" onClick={() => { setError(""); setScan(true); }}>
            Kamera
          </button>
        )}
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            take(paste);
          }}
        >
          <input className="field" value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="Code einfügen" />
          <button type="submit" className="h-12 rounded-card bg-bg px-4 text-sm">Lesen</button>
        </form>
        {error ? <p className="text-sm text-line">{error}</p> : null}
      </div>
    </div>
  );
}

function QrMark({ text }: { text: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
    const n = qr.modules.size;
    const scale = 6;
    const pad = 4;
    canvas.width = (n + pad * 2) * scale;
    canvas.height = canvas.width;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const style = getComputedStyle(document.body);
    ctx.fillStyle = style.color || "#f3f0e4";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = style.backgroundColor || "#141910";
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (qr.modules.get(x, y)) ctx.fillRect((x + pad) * scale, (y + pad) * scale, scale, scale);
      }
    }
  }, [text]);
  return <canvas ref={ref} className="h-52 w-52" aria-label="QR-Code" />;
}

function Scanner({ onRead, onFail }: { onRead: (raw: string) => void; onFail: (message: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const readRef = useRef(onRead);
  const failRef = useRef(onFail);
  readRef.current = onRead;
  failRef.current = onFail;
  useEffect(() => {
    let stop = false;
    let stream: MediaStream | null = null;
    const video = videoRef.current;
    const Detector = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => { detect: (src: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      } catch {
        if (!stop) failRef.current("Keine Kamera. Füg den Code unten ein.");
        return;
      }
      if (stop || !video) return;
      video.srcObject = stream;
      await video.play();
      if (!Detector) {
        failRef.current("Diese Ansicht kann den Code nicht lesen. Füg ihn unten ein.");
        return;
      }
      const detector = new Detector({ formats: ["qr_code"] });
      const tick = async () => {
        if (stop) return;
        try {
          const codes = await detector.detect(video);
          if (codes[0]?.rawValue) {
            readRef.current(codes[0].rawValue);
            return;
          }
        } catch {
          // next frame
        }
        if (!stop) requestAnimationFrame(() => void tick());
      };
      void tick();
    })();
    return () => {
      stop = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);
  return <video ref={videoRef} muted playsInline className="h-48 w-full rounded-card bg-bg object-cover" />;
}
