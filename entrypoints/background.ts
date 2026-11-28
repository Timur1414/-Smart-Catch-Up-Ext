const SERVER_URL = "http://localhost:8080";

export default defineBackground(() => {
    console.log("[Smart Catch-Up] Background started");
    browser.runtime.onMessage.addListener((message, sender, send_response) => {
        if (message?.type === "SET_NOTIFICATION_STATUS") {
            (async (): Promise<void> => {
                if (!message.enabled) {
                    send_response({ success: true, data: null });
                    return;
                }
                try {
                    const response: Response = await fetch(`${SERVER_URL}/api/ext/digest`);
                    if (!response.ok) {
                        console.error(`[VK Smart Catch-Up] Server returned ${response.status}`);
                        send_response({ success: false, status: response.status });
                        return;
                    }
                    const data: any = await response.json();
                    send_response({ success: true, data: data });
                }
                catch (error: any) {
                    console.error("[VK Smart Catch-Up] Fetch error:", error);
                    send_response({ success: false, error: error.message });
                }
            })();
            return true;
        }
    });
});
