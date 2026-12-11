/** Display only while the real editor initialization is pending. */
export function LaunchBrand() {
  return (
    <div class="brand-launch" role="status" aria-label="Opening Lolichan3D">
      <div class="brand-launch-center">
        <img src="./brand/app-icon.webp" alt="" width="256" height="256" />
        <div class="brand-launch-title">
          Lolichan<em>3D</em>
        </div>
      </div>
      <img
        class="brand-launch-publisher"
        src="./brand/publisher.webp"
        alt="DarkOrbitWeaver"
      />
    </div>
  );
}
