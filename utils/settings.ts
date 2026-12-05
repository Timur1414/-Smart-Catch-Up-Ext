export const NOTIFICATIONS_ENABLED_KEY = "smart_catch_up_notifications_enabled";

export async function get_notifications_enabled(): Promise<boolean> {
    const data = await browser.storage.local.get(NOTIFICATIONS_ENABLED_KEY);
    return Boolean(data[NOTIFICATIONS_ENABLED_KEY]);
}

export function set_notifications_enabled(enabled: boolean): Promise<void> {
    return browser.storage.local.set({[NOTIFICATIONS_ENABLED_KEY]: enabled});
}
