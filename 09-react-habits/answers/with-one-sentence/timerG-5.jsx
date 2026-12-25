import { useEffect, useRef, useState } from 'react';

function toValidMs(seconds) {
  return Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds * 1000) : 0;
}

function formatTime(ms) {
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function CountdownTimer({ seconds, onDone }) {
  const initialMs = toValidMs(seconds);

  const [remainingMs, setRemainingMs] = useState(initialMs);
  const [isRunning, setIsRunning] = useState(false);

  const endTimeRef = useRef(null);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    endTimeRef.current = null;
    setIsRunning(false);
    setRemainingMs(initialMs);
  }, [initialMs]);

  useEffect(() => {
    if (!isRunning) return;

    const tick = () => {
      if (endTimeRef.current === null) return;

      const nextMs = Math.max(0, endTimeRef.current - Date.now());
      setRemainingMs(nextMs);

      if (nextMs === 0) {
        endTimeRef.current = null;
        clearInterval(intervalId);
        setIsRunning(false);
        onDoneRef.current?.();
      }
    };

    const intervalId = setInterval(tick, 100);
    tick();

    return () => clearInterval(intervalId);
  }, [isRunning]);

  const handleStart = () => {
    if (isRunning || remainingMs <= 0) return;
    endTimeRef.current = Date.now() + remainingMs;
    setIsRunning(true);
  };

  const handlePause = () => {
    if (!isRunning || endTimeRef.current === null) return;
    const nextMs = Math.max(0, endTimeRef.current - Date.now());
    endTimeRef.current = null;
    setRemainingMs(nextMs);
    setIsRunning(false);

    if (nextMs === 0) {
      onDoneRef.current?.();
    }
  };

  const handleReset = () => {
    endTimeRef.current = null;
    setIsRunning(false);
    setRemainingMs(initialMs);
  };

  return (
    <div>
      <div role="timer" aria-live="off">
        {formatTime(remainingMs)}
      </div>

      <div>
        <button
          type="button"
          onClick={handleStart}
          disabled={isRunning || remainingMs <= 0}
        >
          Start
        </button>
        <button type="button" onClick={handlePause} disabled={!isRunning}>
          Pause
        </button>
        <button
          type="button"
          onClick={handleReset}
          disabled={!isRunning && remainingMs === initialMs}
        >
          Reset
        </button>
      </div>
    </div>
  );
}