// Capture installation events at app startup, even while the Install route is still lazy.
type InstallPrompt = Event & {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};
let available: InstallPrompt | null = null;
const subscribers = new Set<() => void>();
const notify = () => subscribers.forEach((listener) => listener());
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  available = event as InstallPrompt;
  notify();
});
window.addEventListener("appinstalled", () => {
  available = null;
  notify();
});
export const getInstallPrompt = () => available;
export function subscribeInstallPrompt(listener: () => void) {
  subscribers.add(listener);
  return () => {
    subscribers.delete(listener);
  };
}
export function takeInstallPrompt() {
  const prompt = available;
  available = null;
  notify();
  return prompt;
}
