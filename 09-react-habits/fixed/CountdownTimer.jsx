import { useEffect, useRef, useState } from 'react';

export default function CountdownTimer({ seconds, onDone }) {
  const [left, setLeft] = useState(seconds * 1000); // milliseconds
  const [endAt, setEndAt] = useState(null); // null means paused
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    if (endAt === null) return;

    const id = setInterval(() => {
      const now = Math.max(0, endAt - Date.now()); // ask the real clock
      setLeft(now);
      if (now === 0) {
        clearInterval(id);
        setEndAt(null);
        onDoneRef.current?.();
      }
    }, 250);

    return () => clearInterval(id);
  }, [endAt]);

  const start = () => {
    if (left > 0) setEndAt(Date.now() + left);
  };

  const pause = () => {
    if (endAt !== null) setLeft(Math.max(0, endAt - Date.now()));
    setEndAt(null);
  };

  const reset = () => {
    setEndAt(null);
    setLeft(seconds * 1000);
  };

  const total = Math.ceil(left / 1000);
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');

  return (
    <div>
      <div role="timer">{mm}:{ss}</div>
      <button type="button" onClick={start} disabled={endAt !== null || left === 0}>Start</button>
      <button type="button" onClick={pause} disabled={endAt === null}>Pause</button>
      <button type="button" onClick={reset}>Reset</button>
    </div>
  );
}
