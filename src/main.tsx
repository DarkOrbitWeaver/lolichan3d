import { render } from "preact";
import { App } from "./ui/App";
import "./ui/style.css";
const root = document.getElementById("app")!;
// The static boot markup is not managed by Preact. Replace it in the same frame.
root.replaceChildren();
render(<App />, root);
if (
  import.meta.env.PROD &&
  "serviceWorker" in navigator &&
  location.hostname !== "appassets.androidplatform.net"
) {
  navigator.serviceWorker
    .register("./sw.js")
    .catch((error) => console.warn("Offline cache unavailable", error));
}
