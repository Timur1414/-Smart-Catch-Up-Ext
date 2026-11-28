import {try_inject} from "../components/inject.ts";


export default defineContentScript({
    matches: ["https://vk.ru/*"],
    runAt: "document_idle",
    main(): void {
        console.log("[VK Smart Catch-Up] Extension initialised on", window.location.href);
        document.addEventListener("click", async (e: PointerEvent) => {
            const target = e.target as HTMLElement | null;
            if (!target) return;
            const is_bell_clicked: boolean = Boolean(
                target.parentElement?.firstChild?.textContent === "Уведомления" ||
                target.firstChild?.textContent === "Уведомления"
            );
            if (is_bell_clicked) {
                console.log("[VK Smart Catch-Up] Bell clicked");
                let attempts: number = 0;
                const timer = setInterval(async () => {
                    attempts++;
                    const injected: boolean = await try_inject();
                    if (injected || attempts >= 20) {
                        clearInterval(timer);
                    }
                }, 100);
            }
        }, true);
    },
});
