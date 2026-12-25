// CountdownTimer.jsx
import { useEffect, useRef, useState } from 'react';

function sanitizeToMs(seconds) {
  const num = Number(seconds);
  if (!Number.isFinite(num) || num <= 0) {
    return 0;
  }
  return Math.round(num * 1000);
}

function formatTime(totalSeconds) {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function CountdownTimer({ seconds = 0, onDone }) {
  const initialMs = sanitizeToMs(seconds);

  const [displaySeconds, setDisplaySeconds] = useState(() =>
    Math.ceil(initialMs / 1000)
  );
  const [isRunning, setIsRunning] = useState(false);

  const remainingMsRef = useRef(initialMs);
  const endTimeRef = useRef(null);
  const hasCompletedRef = useRef(false);
  const onDoneRef = useRef(onDone);

  // Keep latest onDone callback without restarting the timer
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  // Reset timer if the `seconds` prop changes
  useEffect(() => {
    const nextMs = sanitizeToMs(seconds);
    remainingMsRef.current = nextMs;
    endTimeRef.current = null;
    hasCompletedRef.current = false;
    setIsRunning(false);
    setDisplaySeconds(Math.ceil(nextMs / 1000));
  }, [seconds]);

  useEffect(() => {
    if (!isRunning) {
      return undefined;
    }

    endTimeRef.current = Date.now() + remainingMsRef.current;

    const tick = () => {
      const nextMs = Math.max(0, endTimeRef.current - Date.now());
      remainingMsRef.current = nextMs;

      const nextDisplaySeconds = Math.ceil(nextMs / 1000);
      setDisplaySeconds((prev) =>
        prev !== nextDisplaySeconds ? nextDisplaySeconds : prev
      );

      if (nextMs === 0) {
        clearInterval(intervalId);
        setIsRunning(false);

        if (!hasCompletedRef.current) {
          hasCompletedRef.current = true;
          onDoneRef.current?.();
        }
      }
    };

    const intervalId = setInterval(tick, 100);
    tick();

    return () => {
      clearInterval(intervalId);
    };
  }, [isRunning]);

  const handleStart = () => {
    if (isRunning || remainingMsRef.current <= 0) {
      return;
    }
    hasCompletedRef.current = false;
    setIsRunning(true);
  };

  const handlePause = () => {
    if (!isRunning) {
      return;
    }

    const nextMs =
      endTimeRef.current !== null
        ? Math.max(0, endTimeRef.current - Date.now())
        : remainingMsRef.current;

    remainingMsRef.current = nextMs;
    setDisplaySeconds(Math.ceil(nextMs / 1000));
    setIsRunning(false);

    if (nextMs === 0 && !hasCompletedRef.current) {
      hasCompletedRef.current = true;
      onDoneRef.current?.();
    }
  };

  const handleReset = () => {
    const nextMs = sanitizeToMs(seconds);
    remainingMsRef.current = nextMs;
    endTimeRef.current = null;
    hasCompletedRef.current = false;
    setIsRunning(false);
    setDisplaySeconds(Math.ceil(nextMs / 1000));
  };

  const isAtZero = displaySeconds === 0;

  return (
    <div role="timer" aria-label="Countdown timer">
      <time dateTime={`PT${displaySeconds}S`}>
        {formatTime(displaySeconds)}
      </time>

      <div>
        <button
          type="button"
          onClick={handleStart}
          disabled={isRunning || isAtZero}
        >
          Start
        </button>
        <button
          type="button"
          onClick={handlePause}
          disabled={!isRunning}
        >
          Pause
        </button>
        <button
          type="button"
          onClick={handleReset}
        >
          Reset
        </button>
      </div>
    </div>
  );
}