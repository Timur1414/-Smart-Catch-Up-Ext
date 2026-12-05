export const SERVER_URL = "http://localhost:8080";

type SettingsResponse = {
    code: number;
    message: string;
};

export async function request_settings<T extends SettingsResponse>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(`${SERVER_URL}${path}`, init);
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${path}`);

    const data = await response.json() as T;
    if (data.code !== 0 && !(Number.isInteger(data.code) && data.code >= 200 && data.code < 300)) {
        throw new Error(data.message || `Invalid response from ${path}`);
    }
    return data;
}

export function is_notification_type_list(value: unknown): value is string[] {
    return Array.isArray(value) && value.every((item) => typeof item === "string");
}
