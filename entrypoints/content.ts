import {find_notification_list, try_inject} from "../components/inject.ts";
import type {ContentScriptContext} from "wxt/utils/content-script-context";

function find_notification_bell(): HTMLElement | null {
    const label: HTMLElement | undefined = Array.from(document.querySelectorAll<HTMLElement>("button, a, [role=button]"))
        .find((element: HTMLElement): boolean => element.getAttribute("aria-label") === "Уведомления" ||
            element.textContent?.trim() === "Уведомления");
    return label ?? null;
}

export default defineContentScript({
    matches: ["https://vk.ru/*"],
    runAt: "document_idle",
    main(ctx: ContentScriptContext): void {
        console.log("[VK Smart Catch-Up] Extension initialised on", window.location.href);
        let notifications_logged: boolean = false;
        function log_notifications(): boolean {
            if (notifications_logged) return true;
            const list: HTMLElement | null = find_notification_list();
            if (!list?.children.length) return false;
            const notifications: string[] = Array.from(list.children, (item: Element): string => item.textContent?.trim() ?? "")
                .filter(Boolean);
            if (!notifications.length) return false;
            console.log("[VK Smart Catch-Up] Notifications:", notifications);
            notifications_logged = true;
            return true;
        }

        let startup_attempts: number = 0;
        let bell_opened: boolean = false;
        const startup_timer: number = ctx.setInterval((): void => {
            if (log_notifications() || ++startup_attempts >= 50) {
                clearInterval(startup_timer);
                return;
            }
            if (!bell_opened && !find_notification_list()) {
                const bell: HTMLElement | null = find_notification_bell();
                if (bell) {
                    bell_opened = true;
                    bell.click();
                }
            }
        }, 100);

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
                    log_notifications();
                    const injected: boolean = await try_inject();
                    if (injected || attempts >= 20) {
                        clearInterval(timer);
                    }
                }, 100);
            }
        }, true);
    },
});
