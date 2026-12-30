import { render } from "solid-js/web";
import { App } from "./App.tsx";
import { keepNewestVersion } from "./ui/newest-version.ts";
import "./styles.css";

const root = document.querySelector("#root");
if (!root) throw new Error("index.html has no #root");
root.replaceChildren();
render(() => <App />, root);
keepNewestVersion();
