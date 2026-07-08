import { useState } from "react";

export function SettingsPanel() {
  const [quietMode, setQuietMode] = useState(true);
  const [startOnLogin, setStartOnLogin] = useState(false);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Settings</h1>
        <p className="mt-1 text-sm leading-5 text-ink/65">
          Keep the widget calm, predictable, and employee-controlled.
        </p>
      </div>

      <label className="flex items-center justify-between rounded-lg border border-black/10 bg-white p-4 shadow-sm">
        <span>
          <span className="block text-sm font-semibold">Quiet mode</span>
          <span className="mt-1 block text-xs text-ink/55">Only show gentle reminders.</span>
        </span>
        <input
          checked={quietMode}
          className="h-5 w-5 accent-pulse"
          onChange={(event) => setQuietMode(event.target.checked)}
          type="checkbox"
        />
      </label>

      <label className="flex items-center justify-between rounded-lg border border-black/10 bg-white p-4 shadow-sm">
        <span>
          <span className="block text-sm font-semibold">Start on login</span>
          <span className="mt-1 block text-xs text-ink/55">Planned for the packaged app.</span>
        </span>
        <input
          checked={startOnLogin}
          className="h-5 w-5 accent-pulse"
          onChange={(event) => setStartOnLogin(event.target.checked)}
          type="checkbox"
        />
      </label>
    </div>
  );
}
