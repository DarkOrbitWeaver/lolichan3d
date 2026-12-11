import { render } from "preact";
import { App } from "./ui/App";
import "./ui/style.css";
render(<App />, document.getElementById("app")!);
if (
  import.meta.env.PROD &&
  "serviceWorker" in navigator &&
  location.hostname !== "appassets.androidplatform.net"
) {
  navigator.serviceWorker
    .register("./sw.js")
    .catch((error) => console.warn("Offline cache unavailable", error));
}
