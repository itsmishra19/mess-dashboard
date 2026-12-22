import React, { useEffect, useRef, useState } from 'react';

type Detector = { detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> };
type DetectorWindow = Window & { BarcodeDetector?: new (options: { formats: string[] }) => Detector };

export function QrScanner({ onScan, onClose }: { onScan: (value: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const callback = useRef(onScan);
  callback.current = onScan;
  const [error, setError] = useState('');
  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function start() {
      try {
        const Reader = (window as DetectorWindow).BarcodeDetector;
        if (!Reader || !navigator.mediaDevices?.getUserMedia) {
          setError('Camera scanning is unavailable in this browser. Enter the roll number or use a keyboard scanner.');
          return;
        }
        const reader = new Reader({ formats: ['qr_code'] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        if (stopped) { stream.getTracks().forEach(t => t.stop()); return; }
        if (!video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        const scan = async () => {
          if (stopped || !video.current) return;
          const codes = await reader.detect(video.current);
          if (stopped) return;
          const value = codes[0]?.rawValue.trim();
          if (value) {
            stopped = true;
            stream?.getTracks().forEach(t => t.stop());
            callback.current(value);
          } else timer = setTimeout(() => { void scan().catch(() => setError('Unable to read QR codes.')); }, 250);
        };
        await scan();
      } catch {
        if (!stopped) setError('Camera could not start. Check browser camera permission or enter the roll number.');
      }
    }
    void start();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      stream?.getTracks().forEach(t => t.stop());
    };
  }, []);
  return <div className="modal-backdrop"><div className="modal" role="dialog" aria-modal="true" aria-label="Scan student QR">
    <h3>Scan student QR</h3>
    <video ref={video} playsInline muted className="scanner-video" />
    {error && <p role="alert" className="alert error">{error}</p>}
    <button onClick={onClose}>Close scanner</button>
  </div></div>;
}
