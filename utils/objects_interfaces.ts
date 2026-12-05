export interface Notification {
    created_at: string;
    author: string;
    payload: string;
}

export interface ImportantCategoryObject {
    notification: string;
    timestamp: string;
}

export interface CategoryObject {
    category_type: string;
    text: string;
    rank: number;
}
