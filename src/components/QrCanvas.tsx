import React, { useEffect, useRef } from 'react';
import QRCode from 'qrcode';

interface QrCanvasProps {
  value: string;
  size?: number;
  darkColor?: string;
  lightColor?: string;
  className?: string;
}

export const QrCanvas: React.FC<QrCanvasProps> = ({
  value,
  size = 192,
  darkColor = '#020617',
  lightColor = '#ffffff',
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!canvasRef.current || !value) return;
    QRCode.toCanvas(
      canvasRef.current,
      value,
      {
        width: size,
        margin: 1.5,
        color: {
          dark: darkColor,
          light: lightColor,
        },
      },
      (err) => {
        if (err) console.error('QR generation error:', err);
      }
    );
  }, [value, size, darkColor, lightColor]);

  return <canvas ref={canvasRef} className={`rounded-xl block ${className}`} />;
};
