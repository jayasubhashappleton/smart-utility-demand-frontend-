import React from 'react';

interface MtmcLogoProps {
  className?: string;
  size?: number;
  style?: React.CSSProperties;
  animated?: boolean;
}

export const MtmcLogo: React.FC<MtmcLogoProps> = ({ className = '', size = 36, style, animated = false }) => {
  return (
    <div className={`relative inline-flex items-center justify-center ${className}`} style={{ width: size, height: size, ...style }}>
      {animated && (
        <style>{`
          .mtmc-anim-hex, .mtmc-anim-drop {
            transform-box: fill-box;
            transform-origin: center;
          }
          .mtmc-anim-hex-1 {
            animation: mtmc-pop 0.65s cubic-bezier(0.2, 0.9, 0.3, 1.25) 0.1s forwards,
                       mtmc-breathe 3s ease-in-out 1.5s infinite;
          }
          .mtmc-anim-hex-2 {
            animation: mtmc-pop 0.65s cubic-bezier(0.2, 0.9, 0.3, 1.25) 0.35s forwards,
                       mtmc-breathe 3s ease-in-out 1.75s infinite;
          }
          .mtmc-anim-hex-3 {
            animation: mtmc-pop 0.65s cubic-bezier(0.2, 0.9, 0.3, 1.25) 0.6s forwards,
                       mtmc-breathe 3s ease-in-out 2.0s infinite;
          }
          .mtmc-anim-ring {
            fill: none;
            stroke: #FFFFFF;
            stroke-width: 1.6;
            opacity: 0;
            transform-box: fill-box;
            transform-origin: center;
            animation: mtmc-ripple 2.2s ease-out 1.8s infinite;
          }
          .mtmc-anim-drop {
            animation: mtmc-drop 0.7s cubic-bezier(0.2, 0.9, 0.3, 1.4) 1s forwards,
                       mtmc-float 2.4s ease-in-out 1.9s infinite;
          }
          @keyframes mtmc-pop {
            from { opacity: 0; transform: scale(0.4) rotate(-12deg); }
            to { opacity: 1; transform: scale(1) rotate(0); }
          }
          @keyframes mtmc-breathe {
            0%, 100% { transform: scale(1); }
            50% { transform: scale(1.045); }
          }
          @keyframes mtmc-drop {
            from { opacity: 0; transform: scale(0) translateY(-8px); }
            to { opacity: 1; transform: scale(1) translateY(0); }
          }
          @keyframes mtmc-float {
            0%, 100% { transform: translateY(0); }
            50% { transform: translateY(-2px); }
          }
          @keyframes mtmc-ripple {
            0% { opacity: 0.7; transform: scale(0.5); }
            100% { opacity: 0; transform: scale(2.6); }
          }
        `}</style>
      )}

      <svg
        role="img"
        aria-label="GeoUtilityAI logo, Ward Cells"
        width={size}
        height={size}
        viewBox="0 0 120 120"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
      >
        <polygon
          className={animated ? 'mtmc-anim-hex mtmc-anim-hex-1' : ''}
          points="60.0,14.0 79.1,25.0 79.1,47.0 60.0,58.0 40.9,47.0 40.9,25.0"
          fill="#3366E8"
        />
        <polygon
          className={animated ? 'mtmc-anim-hex mtmc-anim-hex-2' : ''}
          points="39.2,50.0 58.3,61.0 58.3,83.0 39.2,94.0 20.1,83.0 20.1,61.0"
          fill="#8B5CF6"
        />
        <polygon
          className={animated ? 'mtmc-anim-hex mtmc-anim-hex-3' : ''}
          points="80.8,50.0 99.9,61.0 99.9,83.0 80.8,94.0 61.7,83.0 61.7,61.0"
          fill="#1FA2A8"
        />
        {animated && <circle className="mtmc-anim-ring" cx="60" cy="36" r="10" />}
        <path
          className={animated ? 'mtmc-anim-drop' : ''}
          d="M60 24 C60 24 51 34 51 40 a9 9 0 0 0 18 0 C69 34 60 24 60 24 Z"
          fill="#FFFFFF"
        />
      </svg>
    </div>
  );
};
