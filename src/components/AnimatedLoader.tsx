import React, { useState, useEffect } from 'react';

interface AnimatedLoaderProps {
  fullScreen?: boolean;
  onFinish?: () => void;
}

export const AnimatedLoader: React.FC<AnimatedLoaderProps> = ({ fullScreen = true, onFinish }) => {
  const [progress, setProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState('Loading ward data…');
  const [isDone, setIsDone] = useState(false);

  useEffect(() => {
    const msgs = ['Loading ward data…', 'Preparing forecasts…', 'Building the map…', 'Almost ready…'];
    const startTime = performance.now();
    const duration = 2800; // Smooth 2.8s transition for splash

    let frameId: number;

    const step = (now: number) => {
      const p = Math.min((now - startTime) / duration, 1);
      setProgress(p * 100);

      const msg = p < 1 ? msgs[Math.min(3, Math.floor(p * 4))] : 'Ready';
      setStatusMessage(msg);

      if (p < 1) {
        frameId = requestAnimationFrame(step);
      } else {
        setIsDone(true);
        if (onFinish) {
          onFinish();
        }
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [onFinish]);

  const content = (
    <div className={`geo-loader-root ${isDone ? 'done' : 'run'}`}>
      <style>{`
        .geo-loader-root {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 28px;
          padding: 32px 24px;
          font-family: 'Poppins', system-ui, -apple-system, sans-serif;
          user-select: none;
        }
        .geo-stage {
          position: relative;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 20px;
        }
        .geo-glow {
          position: absolute;
          top: -70px;
          width: 300px;
          height: 300px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(51, 102, 232, 0.30), transparent 65%);
          opacity: 0.6;
          animation: geo-glow 3s ease-in-out infinite alternate;
        }
        .geo-logo {
          position: relative;
          width: 140px;
          height: 140px;
        }
        .geo-hex, .geo-drop {
          transform-box: fill-box;
          transform-origin: center;
          opacity: 0;
        }
        .geo-hex-1 {
          animation: geo-pop 0.65s cubic-bezier(0.2, 0.9, 0.3, 1.25) 0.1s forwards,
                     geo-breathe 3s ease-in-out 1.5s infinite;
        }
        .geo-hex-2 {
          animation: geo-pop 0.65s cubic-bezier(0.2, 0.9, 0.3, 1.25) 0.35s forwards,
                     geo-breathe 3s ease-in-out 1.75s infinite;
        }
        .geo-hex-3 {
          animation: geo-pop 0.65s cubic-bezier(0.2, 0.9, 0.3, 1.25) 0.6s forwards,
                     geo-breathe 3s ease-in-out 2.0s infinite;
        }
        .geo-ring {
          fill: none;
          stroke: #FFFFFF;
          stroke-width: 1.6;
          opacity: 0;
          transform-box: fill-box;
          transform-origin: center;
          animation: geo-ripple 2.2s ease-out 1.8s infinite;
        }
        .geo-drop {
          animation: geo-drop 0.7s cubic-bezier(0.2, 0.9, 0.3, 1.4) 1s forwards,
                     geo-float 2.4s ease-in-out 1.9s infinite;
        }
        .geo-word {
          font-size: clamp(30px, 6vw, 42px);
          font-weight: 700;
          line-height: 1.1;
          margin: 0;
          color: #1B2A4E;
          opacity: 0;
          animation: geo-rise 0.7s ease-out 1.2s forwards;
        }
        .geo-word span {
          color: #117F85;
        }
        .geo-tag {
          font-size: 15px;
          color: #4A5470;
          margin: 0;
          opacity: 0;
          animation: geo-rise 0.7s ease-out 1.45s forwards;
          font-weight: 500;
        }
        .geo-meter {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 12px;
          width: min(78vw, 280px);
        }
        .geo-track {
          position: relative;
          width: 100%;
          height: 6px;
          border-radius: 3px;
          background: #D5DBEE;
          overflow: hidden;
          transition: opacity 0.4s;
        }
        .geo-fill {
          position: absolute;
          inset: 0 auto 0 0;
          height: 100%;
          border-radius: 3px;
          background: linear-gradient(90deg, #3366E8, #8B5CF6, #1FA2A8);
          background-size: 200% 100%;
          animation: geo-sweep 1.6s linear infinite;
          transition: width 0.1s linear;
        }
        .geo-status {
          font-size: 14px;
          color: #4A5470;
          margin: 0;
          min-height: 22px;
          font-weight: 500;
        }
        .done .geo-logo {
          animation: geo-ready 0.8s ease-out;
        }
        .done .geo-track {
          opacity: 0;
        }

        @keyframes geo-pop {
          from { opacity: 0; transform: scale(0.4) rotate(-12deg); }
          to { opacity: 1; transform: scale(1) rotate(0); }
        }
        @keyframes geo-breathe {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.045); }
        }
        @keyframes geo-drop {
          from { opacity: 0; transform: scale(0) translateY(-8px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes geo-float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-2px); }
        }
        @keyframes geo-ripple {
          0% { opacity: 0.7; transform: scale(0.5); }
          100% { opacity: 0; transform: scale(2.6); }
        }
        @keyframes geo-rise {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes geo-glow {
          from { transform: scale(0.9); opacity: 0.45; }
          to { transform: scale(1.1); opacity: 0.85; }
        }
        @keyframes geo-sweep {
          from { background-position: 0 0; }
          to { background-position: -200% 0; }
        }
        @keyframes geo-ready {
          0% { transform: scale(1); }
          40% { transform: scale(1.08); }
          100% { transform: scale(1); }
        }

        @media (prefers-reduced-motion: reduce) {
          .geo-glow, .geo-hex, .geo-drop, .geo-ring, .geo-word, .geo-tag, .geo-fill, .geo-logo {
            animation: none !important;
          }
          .geo-hex, .geo-drop, .geo-word, .geo-tag {
            opacity: 1;
          }
        }
      `}</style>

      <div className="geo-stage">
        <div className="geo-glow" aria-hidden="true" />
        <svg
          className="geo-logo"
          role="img"
          aria-label="GeoUtilityAI logo"
          viewBox="0 0 120 120"
          xmlns="http://www.w3.org/2000/svg"
        >
          <polygon
            className="geo-hex geo-hex-1"
            points="60.0,14.0 79.1,25.0 79.1,47.0 60.0,58.0 40.9,47.0 40.9,25.0"
            fill="#3366E8"
          />
          <polygon
            className="geo-hex geo-hex-2"
            points="39.2,50.0 58.3,61.0 58.3,83.0 39.2,94.0 20.1,83.0 20.1,61.0"
            fill="#8B5CF6"
          />
          <polygon
            className="geo-hex geo-hex-3"
            points="80.8,50.0 99.9,61.0 99.9,83.0 80.8,94.0 61.7,83.0 61.7,61.0"
            fill="#1FA2A8"
          />
          <circle className="geo-ring" cx="60" cy="36" r="10" />
          <path
            className="geo-drop"
            d="M60 24 C60 24 51 34 51 40 a9 9 0 0 0 18 0 C69 34 60 24 60 24 Z"
            fill="#FFFFFF"
          />
        </svg>

        <h1 className="geo-word">
          GeoUtility<span>AI</span>
        </h1>
        <p className="geo-tag">Smart utility demand forecasting</p>
      </div>

      <div className="geo-meter">
        <div
          className="geo-track"
          role="progressbar"
          aria-label="Loading"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
        >
          <div className="geo-fill" style={{ width: `${progress}%` }} />
        </div>
        <p className="geo-status" aria-live="polite">
          {statusMessage}
        </p>
      </div>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#F4F6FD] overflow-hidden">
        {content}
      </div>
    );
  }

  return content;
};
