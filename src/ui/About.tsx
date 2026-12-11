import { useState } from "preact/hooks";
import { Icon } from "./Icon";
import metadata from "../../package.json";

export const SUPPORT_URL = "https://ko-fi.com/darkorbitweaver";
const DISMISSED_KEY = "loli-support-intro-dismissed";
let dismissedInSession = false;

interface SupportBridge {
  postMessage(message: string): void;
  onmessage: ((event: MessageEvent<string>) => void) | null;
}
declare global {
  interface Window {
    AndroidSupport?: SupportBridge;
  }
}

export function supportIntroDismissed(): boolean {
  try {
    return dismissedInSession || localStorage.getItem(DISMISSED_KEY) === "1";
  } catch {
    return dismissedInSession;
  }
}
export function dismissSupportIntro(): void {
  dismissedInSession = true;
  try {
    localStorage.setItem(DISMISSED_KEY, "1");
  } catch {}
}

export function SupportLink() {
  const [unavailable, setUnavailable] = useState(false);
  const native = location.hostname === "appassets.androidplatform.net";
  return (
    <div class="support-link-wrap">
      <a
        class="support-link"
        href={SUPPORT_URL}
        target={native ? undefined : "_blank"}
        rel="noopener noreferrer"
        onClick={(e) => {
          if (!native) return;
          e.preventDefault();
          const bridge = window.AndroidSupport;
          if (!bridge) {
            setUnavailable(true);
            return;
          }
          try {
            bridge.onmessage = (event) => {
              bridge.onmessage = null;
              setUnavailable(event.data !== "ok");
            };
            bridge.postMessage("open");
          } catch {
            setUnavailable(true);
          }
        }}
      >
        <Icon name="heart" size={21} />
        <span>Support on Ko-fi</span>
        <Icon name="external" size={17} />
      </a>
      {unavailable && (
        <p class="support-unavailable" role="status">
          Open {SUPPORT_URL} in your browser.
        </p>
      )}
    </div>
  );
}

export function About() {
  return (
    <div class="about-page">
      <div class="about-hero">
        <img src="./brand/launch-mark.svg" width="100" height="100" alt="" />
        <h2>
          Lolichan<span>3D</span>
        </h2>
        <p>Version {metadata.version}</p>
      </div>
      <section class="about-block">
        <h3>Developer</h3>
        <div class="about-developer">
          <img src="./brand/publisher.webp" alt="DarkOrbitWeaver" />
          <strong>DarkOrbitWeaver</strong>
        </div>
        <p>
          Made for creative freedom. Offline, independent and built for touch.
        </p>
      </section>
      <section class="about-block">
        <h3>Contributors</h3>
        <div class="credit-row">
          <span class="credit-icon">
            <Icon name="heart" />
          </span>
          <div>
            <strong>Moreno lkfat</strong>
            <small>Special thanks</small>
          </div>
        </div>
      </section>
      <section class="about-block support-block">
        <h3>Support the project</h3>
        <p>
          If you enjoy Lolichan3D, you can support its development. Completely
          optional.
        </p>
        <SupportLink />
      </section>
    </div>
  );
}

export function SupportIntro({
  dismiss,
  about,
}: {
  dismiss: () => void;
  about: () => void;
}) {
  return (
    <aside class="support-intro" aria-label="About and support">
      <div class="support-intro-heading">
        <Icon name="heart" size={20} />
        <strong>Made for creators</strong>
      </div>
      <p>
        Meet the people behind Lolichan3D and support its development if you
        like.
      </p>
      <div class="support-intro-actions">
        <button
          onClick={() => {
            dismiss();
            about();
          }}
        >
          About &amp; support
        </button>
        <button onClick={dismiss}>Don't show again</button>
      </div>
    </aside>
  );
}
