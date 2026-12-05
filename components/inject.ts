import { get_toggle_element } from "../components/toggle";
import { get_notifications_enabled, set_notifications_enabled } from "../utils/settings";
import {
    create_digest_element,
    populate_digest_content,
    set_digest_loading,
    set_digest_error,
    type DigestData,
} from "../components/digest";

const TOGGLE_CONTAINER_ID = "smart-catch-up-toggle-wrap";
const DIGEST_CONTAINER_ID = "smart-catch-up-digest-wrap";

export function update_toggle_ui(toggle: HTMLElement, active: boolean): void {
    toggle.dataset.enabled = String(active);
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
        populate_digest_content(digest_container, data);
    } catch (error: any) {
        console.error("[VK Smart Catch-Up] Error fetching digest:", error);
        set_digest_error(digest_container, "Ошибка при получении дайджеста");
    }
}

function apply_notification_state(
    toggle: HTMLElement, profile_container: HTMLElement, notify_list: HTMLElement, is_enabled: boolean
): void {
    const needs_digest = toggle.dataset.enabled !== "true" || !profile_container.querySelector(`#${DIGEST_CONTAINER_ID}`);
    update_toggle_ui(toggle, is_enabled);
    ensure_digest_container(profile_container, notify_list);
    update_display_visibility(profile_container, is_enabled);
    if (is_enabled && needs_digest) {
        void fetch_and_render_digest(profile_container, notify_list);
    }
}

export function sync_notification_state(is_enabled: boolean): void {
    const profile_container = find_profile_container();
    const toggle = profile_container?.querySelector<HTMLElement>(`#${TOGGLE_CONTAINER_ID}`);
    const notify_list = profile_container?.querySelector<HTMLElement>("div[role=list]");
    if (profile_container && toggle && notify_list) {
        apply_notification_state(toggle, profile_container, notify_list, is_enabled);
    }
}

async function inject_notification_toggle(
    profile_container: HTMLElement,
    container: HTMLElement,
    notify_list: HTMLElement
): Promise<void> {
    const existing_toggle = profile_container.querySelector<HTMLElement>(`#${TOGGLE_CONTAINER_ID}`);
    if (existing_toggle) {
        apply_notification_state(existing_toggle, profile_container, notify_list, existing_toggle.dataset.enabled === "true");
        return;
    }
    const is_enabled = await get_notifications_enabled();
    if (!container.isConnected || profile_container.querySelector(`#${TOGGLE_CONTAINER_ID}`)) return;
    const toggle: HTMLDivElement = get_toggle_element(is_enabled);
    let saving = false;
    toggle.addEventListener("click", async (e: PointerEvent) => {
        e.stopPropagation();
        e.preventDefault();
        if (saving) return;
        saving = true;
        try {
            const enabled = toggle.dataset.enabled !== "true";
            await set_notifications_enabled(enabled);
            window.dispatchEvent(new CustomEvent("scu_notifications_toggle_change", {detail: {enabled}}));
        } catch (error) {
            console.error("[VK Smart Catch-Up] Failed to save setting:", error);
        } finally {
            saving = false;
        }
    });

    const computedDisplay: string = window.getComputedStyle(container).display;
    if (computedDisplay !== "flex" && computedDisplay !== "inline-flex") {
        container.style.display = "flex";
        container.style.alignItems = "center";
    }
    container.prepend(toggle);
    apply_notification_state(toggle, profile_container, notify_list, is_enabled);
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
