/** Brand remains visible only while actual initialization is pending. */
export function LaunchBrand() {
  return (
    <div class="brand-launch" role="status" aria-label="Opening Lolichan3D">
      <div class="brand-launch-center">
        <img src="./brand/launch-mark.svg" alt="" width="256" height="256" />
        <div class="brand-launch-title">
          Lolichan<em>3D</em>
        </div>
      </div>
      <div class="brand-launch-publisher" aria-label="DarkOrbitWeaver">
        <svg viewBox="0 0 64 40" aria-hidden="true">
          <circle
            cx="32"
            cy="20"
            r="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <ellipse
            cx="32"
            cy="20"
            rx="30"
            ry="3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </svg>
        <span>
          DarkOrbit<span class="publisher-muted">Weaver</span>
        </span>
      </div>
    </div>
  );
}
