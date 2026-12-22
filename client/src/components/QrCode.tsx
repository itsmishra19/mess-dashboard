import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export function QrCode({ value, label }: { value: string; label: string }) {
  const [image, setImage] = useState('');
  useEffect(() => {
    let active = true;
    setImage('');
    QRCode.toDataURL(value, { width: 240, margin: 2 }).then(url => {
      if (active) setImage(url);
    }).catch(() => { if (active) setImage(''); });
    return () => { active = false; };
  }, [value]);
  return image ? <img className="qr-image" src={image} alt={label} /> : <p>QR code unavailable.</p>;
}
