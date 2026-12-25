import { useEffect, useRef, useState } from 'react';

function formatTime(totalSeconds) {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;

  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function CountdownTimer({ seconds = 0, onDone }) {
  const initialSeconds = Math.max(0, Math.floor(seconds));
  const [timeLeft, setTimeLeft] = useState(initialSeconds);
  const [isRunning, setIsRunning] = useState(false);

  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    setIsRunning(false);
    setTimeLeft(Math.max(0, Math.floor(seconds)));
  }, [seconds]);

  useEffect(() => {
    if (!isRunning) return;

    if (timeLeft <= 0) {
      setIsRunning(false);
      onDoneRef.current?.();
      return;
    }

    const timeoutId = setTimeout(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => clearTimeout(timeoutId);
  }, [isRunning, timeLeft]);

  const handleStart = () => {
    if (timeLeft > 0) {
      setIsRunning(true);
    }
  };

  const handlePause = () => {
    setIsRunning(false);
  };

  const handleReset = () => {
    setIsRunning(false);
    setTimeLeft(initialSeconds);
  };

  return (
    <div>
      <div role="timer" aria-live="polite">
        {formatTime(timeLeft)}
      </div>
      <div>
        <button
          type="button"
          onClick={handleStart}
          disabled={isRunning || timeLeft <= 0}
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
          disabled={!isRunning && timeLeft === initialSeconds}
        >
          Reset
        </button>
      </div>
    </div>
  );
}