import { render } from "preact";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource/atkinson-hyperlegible-next/400.css";
import "@fontsource/atkinson-hyperlegible-next/700.css";
import "@fontsource/noto-sans-bengali/400.css";
import "@fontsource/noto-sans-bengali/700.css";
import "./styles/trail.css";
import { App } from "./ui/app";
import { boot } from "./services/state";

render(<App />, document.getElementById("app")!);
void boot();
