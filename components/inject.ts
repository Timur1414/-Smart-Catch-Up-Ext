import { get_toggle_element } from "../components/toggle";
import {
    create_digest_element,
    populate_digest_content,
    set_digest_loading,
    set_digest_error,
    type DigestData,
} from "../components/digest";

const TOGGLE_CONTAINER_ID = "smart-catch-up-toggle-wrap";
const DIGEST_CONTAINER_ID = "smart-catch-up-digest-wrap";
const STORAGE_KEY = "smart_catch_up_notifications_enabled";

let cached_digest_data: DigestData | null = null;

export function update_toggle_ui(toggle: HTMLElement, active: boolean): void {
    const track = toggle.querySelector(".scu-switch-track") as HTMLElement;
    const thumb = toggle.querySelector(".scu-switch-thumb") as HTMLElement;
    const icon_path = toggle.querySelector("svg path") as SVGPathElement;

    if (track && thumb && icon_path) {
        track.style.backgroundColor = active ? "var(--vkui--color_background_accent, #2688eb)" : "var(--vkui--color_icon_tertiary, #555555)";
        thumb.style.left = active ? "14px" : "2px";
        icon_path.setAttribute("fill", active ? "var(--vkui--color_icon_accent, #2688eb)" : "var(--vkui--color_icon_secondary, #828282)");
    }
}

function update_display_visibility(profile_container: HTMLElement, active: boolean): void {
    const notify_list: HTMLElement | null = profile_container.querySelector<HTMLElement>("div[role=list]");
    const digest_container: HTMLElement | null = profile_container.querySelector<HTMLElement>(`#${DIGEST_CONTAINER_ID}`);
    if (notify_list) {
        notify_list.style.display = active ? "none" : "";
    }
    if (digest_container) {
        digest_container.style.display = active ? "block" : "none";
    }
}

function ensure_digest_container(profile_container: HTMLElement, notify_list: HTMLElement): HTMLElement {
    let digest_container: HTMLElement | null = profile_container.querySelector<HTMLElement>(`#${DIGEST_CONTAINER_ID}`);
    if (!digest_container) {
        digest_container = create_digest_element();
        notify_list.insertAdjacentElement("afterend", digest_container);
    }
    return digest_container;
}

async function fetch_and_render_digest(profile_container: HTMLElement, notify_list: HTMLElement): Promise<void> {
    const digest_container: HTMLElement | null = ensure_digest_container(profile_container, notify_list);
    set_digest_loading(digest_container);
    try {
        const response: any = await browser.runtime.sendMessage({
            type: "SET_NOTIFICATION_STATUS",
            enabled: true,
        });
        if (!response?.success) {
            console.error(`[VK Smart Catch-Up] Server error or request failed`, response);
            set_digest_error(digest_container, "Не удалось загрузить дайджест");
            return;
        }
        const data: DigestData = response.data?.data ?? response.data;
        cached_digest_data = data;
        populate_digest_content(digest_container, data);
    } catch (error: any) {
        console.error("[VK Smart Catch-Up] Error fetching digest:", error);
        set_digest_error(digest_container, "Ошибка при получении дайджеста");
    }
}

async function sync_notification_state(profile_container: HTMLElement, notify_list: HTMLElement): Promise<void> {
    const data: {[key: string]: unknown} = await browser.storage.local.get([STORAGE_KEY]);
    const is_enabled: boolean = Boolean(data[STORAGE_KEY] ?? false);
    const toggle: HTMLElement | null = profile_container.querySelector<HTMLElement>(`#${TOGGLE_CONTAINER_ID}`);
    if (toggle) {
        update_toggle_ui(toggle, is_enabled);
    }
    ensure_digest_container(profile_container, notify_list);
    update_display_visibility(profile_container, is_enabled);
    if (is_enabled && !cached_digest_data) {
        await fetch_and_render_digest(profile_container, notify_list);
    }
}

async function inject_notification_toggle(
    profile_container: HTMLElement,
    container: HTMLElement,
    notify_list: HTMLElement
): Promise<void> {
    if (profile_container.querySelector(`#${TOGGLE_CONTAINER_ID}`)) {
        await sync_notification_state(profile_container, notify_list);
        return;
    }
    const data: {[key: string]: unknown} = await browser.storage.local.get([STORAGE_KEY]);
    let is_enabled: boolean = Boolean(data[STORAGE_KEY] ?? false);
    const toggle: HTMLDivElement = get_toggle_element(is_enabled);
    ensure_digest_container(profile_container, notify_list);
    update_display_visibility(profile_container, is_enabled);
    if (is_enabled) {
        await fetch_and_render_digest(profile_container, notify_list);
    }
    toggle.addEventListener("click", async (e: PointerEvent) => {
        e.stopPropagation();
        e.preventDefault();
        is_enabled = !is_enabled;
        update_toggle_ui(toggle, is_enabled);
        update_display_visibility(profile_container, is_enabled);
        await browser.storage.local.set({ [STORAGE_KEY]: is_enabled });
        console.log("[VK Smart Catch-Up] Notifications toggle is now:", is_enabled ? "ON" : "OFF");
        window.dispatchEvent(
            new CustomEvent("scu_notifications_toggle_change", {
                detail: { enabled: is_enabled },
            })
        );
        if (is_enabled) {
            await fetch_and_render_digest(profile_container, notify_list);
        } else {
            try {
                await browser.runtime.sendMessage({
                    type: "SET_NOTIFICATION_STATUS",
                    enabled: false,
                });
            } catch (err) {
                console.warn("[VK Smart Catch-Up] Failed to notify background about toggle off", err);
            }
        }
    });

    const computedDisplay: string = window.getComputedStyle(container).display;
    if (computedDisplay !== "flex" && computedDisplay !== "inline-flex") {
        container.style.display = "flex";
        container.style.alignItems = "center";
    }
    container.prepend(toggle);
    console.log("[VK Smart Catch-Up] Successfully injected toggle into header bar:", container);
}

function find_profile_container(): HTMLElement | null {
    let container: HTMLSpanElement | null = Array.from(document.querySelectorAll("span"))
        .find((span: HTMLSpanElement): boolean => span.textContent?.trim() === "Ваш профиль") ?? null;
    for (let level: number = 0; level < 13 && container; level++) {
        container = container.parentElement;
    }
    return container;
}

export function find_notification_list(): HTMLElement | null {
    return find_profile_container()?.querySelector<HTMLElement>("div[role=list]") ?? null;
}

export async function try_inject(): Promise<boolean> {
    const profile_container: HTMLElement | null = find_profile_container();
    const notify_list: HTMLElement | null | undefined = profile_container?.querySelector<HTMLElement>("div[role=list]");
    if (!profile_container || !notify_list?.parentElement?.parentElement) {
        return false;
    }
    await inject_notification_toggle(profile_container, notify_list.parentElement, notify_list);
    return true;
}
