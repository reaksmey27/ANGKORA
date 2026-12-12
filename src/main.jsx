import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./index.css";
window.gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent("gmp-quota-exceeded"));
};
const origConsoleError = console.error;
console.error = (...args) => {
  origConsoleError.apply(console, args);
  const msg = args.map((a) => String(a)).join(" ");
  if (msg.includes("OverQuotaMapError") || msg.includes("QuotaExceededError")) {
    window.dispatchEvent(new CustomEvent("gmp-quota-exceeded"));
  }
};
const root = createRoot(document.getElementById("root"));
if (window.location.pathname.startsWith("/admin")) {
  import("./features/admin/AdminApp.jsx")
    .then(({ AdminApp }) => root.render(<AdminApp />))
    .catch((error) => {
      console.error("Unable to load the admin dashboard.", error);
      root.render(
        <main className="min-h-screen p-8 text-sm text-red-700">
          The admin dashboard could not be loaded. Please reload the page.
        </main>,
      );
    });
} else {
  root.render(<App />);
}
