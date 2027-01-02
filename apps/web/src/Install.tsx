import { useState, useSyncExternalStore } from "react";
import { Download, Share2, Smartphone } from "lucide-react";
import { Back, Button, Mark, Notice } from "../../../packages/ui/src";

import {
  getInstallPrompt,
  subscribeInstallPrompt,
  takeInstallPrompt,
} from "./installPrompt";

export function InstallPage() {
  const availablePrompt = useSyncExternalStore(
    subscribeInstallPrompt,
    getInstallPrompt,
    () => null,
  );
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const standalone =
    matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone;
  async function install() {
    const prompt = takeInstallPrompt();
    if (!prompt) return;
    setPending(true);
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      setMessage(
        choice.outcome === "accepted"
          ? "Installation requested. Follow your browser’s confirmation."
          : "You can install later from your browser menu.",
      );
    } catch {
      setMessage("Use your browser menu to install MerryCircle.");
    } finally {
      setPending(false);
    }
  }
  return (
    <main className="container narrow install-page" tabIndex={-1}>
      <Back to="/discover" />
      <div className="install-mark">
        <Mark />
      </div>
      <div className="eyebrow">Your circle, a tap away</div>
      <h1>Take MerryCircle with you.</h1>
      <p>
        Add MerryCircle to your Home Screen for a full-screen app experience. No
        app store download needed.
      </p>
      {standalone ? (
        <Notice tone="success">You’re already using the installed app.</Notice>
      ) : availablePrompt ? (
        <Button
          className="full"
          pending={pending}
          onClick={() => void install()}
        >
          <Download size={20} /> Install MerryCircle
        </Button>
      ) : (
        <Notice>
          Install from your browser using the steps below. The install option
          depends on your device and browser.
        </Notice>
      )}
      {message && <Notice>{message}</Notice>}
      <section className="panel">
        <h2>
          <Share2 size={22} /> On iPhone or iPad
        </h2>
        <ol>
          <li>Open MerryCircle in Safari.</li>
          <li>
            Tap Share, then <strong>Add to Home Screen</strong>.
          </li>
          <li>If offered, enable Open as Web App, then tap Add.</li>
        </ol>
      </section>
      <section className="panel">
        <h2>
          <Smartphone size={22} /> On Android
        </h2>
        <ol>
          <li>Open MerryCircle in Chrome.</li>
          <li>Tap Install MerryCircle above, or open the browser menu.</li>
          <li>
            Choose <strong>Install app</strong> or{" "}
            <strong>Add to Home screen</strong> and confirm.
          </li>
        </ol>
      </section>
      <p className="small muted">
        An internet connection is needed for gatherings, invitations, bookings
        and private information. Installation never downloads your private
        account data for offline use. Your browser may ask you to sign in again
        the first time you open the installed app.
      </p>
    </main>
  );
}
