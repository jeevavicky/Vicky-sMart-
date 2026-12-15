import React from 'react';

interface NethajiLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'custom';
  width?: number | string;
  height?: number | string;
  theme?: 'natural-green' | 'on-green' | 'on-white' | 'on-dark';
  withBackground?: boolean;
  animated?: boolean;
}

export const NethajiLogo: React.FC<NethajiLogoProps> = ({
  className = '',
  size = 'md',
  width,
  height,
  withBackground = false,
  animated = false,
}) => {
  const sizeMap = {
    sm: { w: 120, h: 120 },
    md: { w: 200, h: 200 },
    lg: { w: 280, h: 280 },
    xl: { w: 360, h: 360 },
    custom: { w: width || 240, h: height || 240 },
  };

  const currentSize = sizeMap[size] || sizeMap.md;
  const imgWidth = width || currentSize.w;
  const imgHeight = height || currentSize.h;

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${
        withBackground ? 'bg-white rounded-3xl p-2 shadow-md border border-emerald-200/80' : ''
      } ${className}`}
    >
      <img
        src="/assets/aistudio/IMG_3128_890cd1e3.jpeg"
        alt="Vicky's Mart Logo"
        width={typeof imgWidth === 'number' ? imgWidth : undefined}
        height={typeof imgHeight === 'number' ? imgHeight : undefined}
        style={{
          width: typeof imgWidth === 'string' ? imgWidth : undefined,
          height: typeof imgHeight === 'string' ? imgHeight : undefined,
        }}
        referrerPolicy="no-referrer"
        className={`w-full h-auto max-w-full object-contain rounded-xl ${
          animated ? 'animate-in fade-in zoom-in-95 duration-500' : ''
        }`}
      />
    </div>
  );
};
