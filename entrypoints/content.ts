import {find_notification_list, sync_notification_state, try_inject} from "../components/inject.ts";
import {mount_notification_settings} from "../components/settings";
import {NOTIFICATIONS_ENABLED_KEY} from "../utils/settings";
import type {Notification} from "../utils/objects_interfaces";

const NOTIFICATION_TEXT = /^(?<created_at>\d+\s*(?:сек|мин|ч|д|нед|мес|г|лет)\.?\s+назад|только что|сегодня|вчера)\s*(?<author>.*?)Действия\s*(?<payload>[\s\S]*)$/iu;

function parse_notification(item: Element): Notification | null {
    const fallback = item.textContent?.trim().match(NOTIFICATION_TEXT)?.groups;
    const content = item.cloneNode(true) as Element;
    const timestamp: Element | null = content.querySelector("time, [data-created-at], .feedback_row_date");
    const author_element: Element | null = content.querySelector('[rel~="author"], [data-author], .feedback_row_from a');
    const created_at: string = (timestamp?.getAttribute("datetime") ||
        timestamp?.getAttribute("data-created-at") || timestamp?.textContent || fallback?.created_at || "").trim();
    const author: string = (author_element?.getAttribute("data-author") || author_element?.textContent || fallback?.author || "").trim();
    timestamp?.remove();
    author_element?.remove();
    const payload_element: Element | null = content.querySelector("[data-payload], .feedback_row_text");
    const payload: string = (payload_element?.getAttribute("data-payload") ||
        payload_element?.textContent || (fallback?.payload ?? content.textContent) || "").trim();
    return created_at || author || payload ? {created_at, author, payload} : null;
}

async function send_notifications(): Promise<void> {
    const list: HTMLElement | null = find_notification_list();
    if (!list?.children.length) return;
    const notifications: Notification[] = Array.from(list.children, parse_notification)
        .filter((notification: Notification | null): notification is Notification => notification !== null);
    if (!notifications.length) return;
    console.log("[VK Smart Catch-Up] Notifications:", notifications);
    browser.runtime.sendMessage({
        type: "SEND_NOTIFICATIONS",
        notifications,
    }).catch((error: any) => {
        console.error("[VK Smart Catch-Up] Failed to contact background:", error);
    });
}

export default defineContentScript({
    matches: ["https://vk.ru/*"],
    runAt: "document_idle",
    main(ctx): void {
        mount_notification_settings(ctx);
        const on_storage_change: Parameters<typeof browser.storage.onChanged.addListener>[0] = (changes, area) => {
            const change = changes[NOTIFICATIONS_ENABLED_KEY];
            if (area === "local" && change) sync_notification_state(Boolean(change.newValue));
        };
        browser.storage.onChanged.addListener(on_storage_change);
        ctx.onInvalidated(() => browser.storage.onChanged.removeListener(on_storage_change));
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
                    await send_notifications();
                    const injected: boolean = await try_inject();
                    if (injected || attempts >= 20) {
                        clearInterval(timer);
                    }
                }, 100);
            }
        }, true);
    },
});
