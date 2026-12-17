/** Sun and moon switch. Dark is the default. The knob slides; motion is skipped when requested. */

export function ThemeSwitch({ theme, onToggle }: { theme: 'dark' | 'light'; onToggle: () => void }) {
  const light = theme === 'light';
  return (
    <button
      type="button"
      className={`theme-switch ${light ? 'is-light' : 'is-dark'}`}
      role="switch"
      aria-checked={light}
      aria-label={light ? 'Light theme on. Switch to dark.' : 'Dark theme on. Switch to light.'}
      onClick={onToggle}
    >
      <span className="theme-knob" aria-hidden="true">
        {light ? '☀' : '☾'}
      </span>
    </button>
  );
}
