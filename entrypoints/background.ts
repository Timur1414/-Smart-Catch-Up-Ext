import type {Notification} from "../utils/objects_interfaces";
import {is_notification_type_list, request_settings, SERVER_URL} from "../utils/backend";

const SENT_NOTIFICATION_HASHES_KEY = "smart_catch_up_sent_notification_hashes";
const SETTINGS_PATH = "/api/ext/settings";

function selectable_notification_types(types: string[]): string[] {
    return types.filter((type) => type !== "no_type");
}

async function load_important_notification_settings() {
    const [available, selected] = await Promise.all([
        request_settings<{ code: number; message: string; types: string[] }>("/api/ext/notification_types"),
        request_settings<{ code: number; message: string; important_types: string[] }>(SETTINGS_PATH),
    ]);
    if (!is_notification_type_list(available.types) || !is_notification_type_list(selected.important_types)) {
        throw new Error("Invalid notification types in settings response");
    }
    return {
        success: true,
        types: selectable_notification_types(available.types),
        important_types: selectable_notification_types(selected.important_types),
    };
}

async function save_important_notification_settings(important_types: unknown) {
    if (!is_notification_type_list(important_types)) throw new Error("Invalid notification types");
    await request_settings(SETTINGS_PATH, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({important_types: selectable_notification_types(important_types)}),
    });
    return {success: true};
}

async function hash_notification({author, payload}: Notification): Promise<string> {
    const data = new TextEncoder().encode(JSON.stringify([author, payload]));
    const digest = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function send_new_notifications(notifications: Notification[]) {
    const stored = await browser.storage.local.get(SENT_NOTIFICATION_HASHES_KEY);
    const hashes = new Set<string>(stored[SENT_NOTIFICATION_HASHES_KEY] as string[] | undefined);
    const incoming = await Promise.all(notifications.map(async (notification) => ({
        notification,
        hash: await hash_notification(notification),
    })));
    const new_notifications: Notification[] = [];
    for (const {notification, hash} of incoming) {
        if (hashes.has(hash)) continue;
        hashes.add(hash);
        new_notifications.push(notification);
    }
    if (!new_notifications.length) return {success: true};

    const response = await fetch(`${SERVER_URL}/api/ext/receive`, {
        method: "POST",
        body: JSON.stringify({notifications: new_notifications}),
    });
    if (!response.ok) {
        console.error(`[VK Smart Catch-Up] Server returned ${response.status}`);
        return {success: false, status: response.status};
    }

    await browser.storage.local.set({[SENT_NOTIFICATION_HASHES_KEY]: Array.from(hashes)});
    return {success: true};
}

export default defineBackground(() => {
    console.log("[Smart Catch-Up] Background started");
    let notification_queue = Promise.resolve();
    browser.runtime.onMessage.addListener((message, sender, send_response) => {
        if (message?.type === "GET_IMPORTANT_NOTIFICATION_SETTINGS" || message?.type === "SAVE_IMPORTANT_NOTIFICATION_SETTINGS") {
            const result = message.type === "GET_IMPORTANT_NOTIFICATION_SETTINGS"
                ? load_important_notification_settings()
                : save_important_notification_settings(message.important_types);
            void result.catch((error: unknown) => {
                console.error("[VK Smart Catch-Up] Settings request failed:", error);
                return {success: false, error: String(error)};
            }).then(send_response);
            return true;
        }
        if (message?.type === "SET_NOTIFICATION_STATUS") {
            (async (): Promise<void> => {
                if (!message.enabled) {
                    send_response({success: true, data: null});
                    return;
                }
                try {
                    const response: Response = await fetch(`${SERVER_URL}/api/ext/digest`);
                    if (!response.ok) {
                        console.error(`[VK Smart Catch-Up] Server returned ${response.status}`);
                        send_response({success: false, status: response.status});
                        return;
                    }
                    const data: any = await response.json();
                    send_response({success: true, data: data});
                } catch (error: any) {
                    console.error("[VK Smart Catch-Up] Fetch error:", error);
                    send_response({success: false, error: error.message});
                }
            })();
            return true;
        }
        if (message?.type === "SEND_NOTIFICATIONS") {
            const result = notification_queue
                .then(() => send_new_notifications(message.notifications))
                .catch((error: unknown) => {
                    console.error("[VK Smart Catch-Up] Failed to send notifications:", error);
                    return {success: false, error: String(error)};
                });
            notification_queue = result.then(() => undefined);
            void result.then(send_response);
            return true;
        }
    });
});
