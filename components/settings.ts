import type {ContentScriptContext} from "wxt/utils/content-script-context";
import {translated_types} from "../utils/translated_clusters";

export function mount_notification_settings(ctx: ContentScriptContext): void {
    const section = document.createElement("section");
    section.style.cssText = `
        margin: 0 0 16px;
        padding: 16px 20px;
        border-radius: 12px;
        background: var(--vkui--color_background_content, Canvas);
        color: var(--vkui--color_text_primary, CanvasText);
    `;

    const heading = document.createElement("h2");
    heading.textContent = "Smart Catch-Up";
    heading.style.cssText = "margin: 0 0 12px; font-size: 16px;";

    const dropdown = document.createElement("details");
    dropdown.style.cssText = `
        border: 1px solid var(--vkui--color_separator_primary, GrayText);
        border-radius: 8px;
        background: var(--vkui--color_background_secondary, Canvas);
    `;
    const summary = document.createElement("summary");
    summary.textContent = "Важные уведомления";
    summary.style.cssText = "padding: 10px 12px; cursor: pointer;";

    const choices = document.createElement("fieldset");
    choices.setAttribute("aria-label", "Категории важных уведомлений");
    choices.style.cssText = "border: 0; margin: 0; padding: 0 12px 8px; max-height: 260px; overflow-y: auto;";
    dropdown.append(summary, choices);

    const status = document.createElement("div");
    status.setAttribute("role", "status");
    section.append(heading, dropdown, status);

    const inputs = new Map<string, HTMLInputElement>();
    let selected_ids = new Set<string>();
    let loading = false;
    let loaded = false;

    function render_selection(): void {
        let count = 0;
        for (const [id, input] of inputs) {
            input.checked = selected_ids.has(id);
            if (input.checked) count++;
        }
        summary.textContent = count ? `Важные уведомления (${count})` : "Важные уведомления";
    }

    async function load_setting(): Promise<void> {
        if (loaded || loading) return;
        loading = true;
        status.textContent = "Загрузка вариантов…";
        try {
            const response = await browser.runtime.sendMessage({type: "GET_IMPORTANT_NOTIFICATION_SETTINGS"});
            if (!response?.success) throw new Error(response?.error ?? "Missing settings response");
            selected_ids = new Set(response.important_types);
            for (const id of new Set<string>(response.types)) {
                const row = document.createElement("label");
                row.style.cssText = "display: flex; align-items: center; gap: 8px; padding: 6px 0; cursor: pointer;";
                const input = document.createElement("input");
                input.type = "checkbox";
                input.value = id;
                inputs.set(id, input);
                row.append(input, translated_types.get(id) ?? id);
                choices.append(row);
            }
            render_selection();
            status.textContent = inputs.size ? "" : "Нет доступных типов уведомлений";
            loaded = true;
        } catch (error) {
            status.textContent = "Не удалось загрузить настройку";
            console.error("[VK Smart Catch-Up] Failed to load setting:", error);
        } finally {
            loading = false;
        }
    }

    choices.addEventListener("change", async (event) => {
        const input = event.target;
        if (!(input instanceof HTMLInputElement)) return;
        const ids = new Set(selected_ids);
        if (input.checked) ids.add(input.value);
        else ids.delete(input.value);

        choices.disabled = true;
        try {
            const response = await browser.runtime.sendMessage({
                type: "SAVE_IMPORTANT_NOTIFICATION_SETTINGS",
                important_types: Array.from(ids),
            });
            if (!response?.success) throw new Error(response?.error ?? "Missing settings response");
            selected_ids = ids;
            status.textContent = "";
        } catch (error) {
            status.textContent = "Не удалось сохранить настройку";
            console.error("[VK Smart Catch-Up] Failed to save setting:", error);
        } finally {
            choices.disabled = false;
            render_selection();
        }
    });

    function render(): void {
        const container = document.querySelector<HTMLElement>('#page_body #spa_layout_content [role="main"]');
        if (!container) return;

        const first_vk_section = Array.from(container.children)
            .find((child) => child !== section && child.matches("section"));
        if (!first_vk_section || section.nextElementSibling === first_vk_section) return;

        const needs_loading = !section.isConnected;
        first_vk_section.before(section);
        if (needs_loading) void load_setting();
    }

    const observer = new MutationObserver(render);
    function update_route(): void {
        const url = new URL(window.location.href);
        if (url.pathname === "/settings" && url.searchParams.get("act") === "notify") {
            observer.observe(document.body, {childList: true, subtree: true});
            render();
        } else {
            observer.disconnect();
            dropdown.open = false;
            section.remove();
        }
    }

    ctx.addEventListener(window, "wxt:locationchange", update_route);
    ctx.onInvalidated(() => {
        observer.disconnect();
        section.remove();
    });
    update_route();
}
