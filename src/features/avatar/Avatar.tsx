import { useRef } from "react";

export function Avatar() {
  const pointer = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  const onPointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    pointer.current = { x: event.screenX, y: event.screenY, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!pointer.current) return;
    const x = event.screenX - pointer.current.x;
    const y = event.screenY - pointer.current.y;
    if (Math.abs(x) + Math.abs(y) < 2) return;
    pointer.current = { x: event.screenX, y: event.screenY, moved: true };
    void window.pulseAI.moveAvatar({ x, y });
  };

  const onPointerUp = () => {
    if (pointer.current && !pointer.current.moved) void window.pulseAI.toggleWidget();
    pointer.current = null;
  };

  return (
    <main className="avatar-stage">
      <button
        aria-label="Open PulseAI conversation"
        className="avatar-button"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        type="button"
      >
        <span className="avatar-aura" />
        <img alt="Pulse, your desktop companion" draggable={false} src="/avatar/pulse.png" />
      </button>
    </main>
  );
}
