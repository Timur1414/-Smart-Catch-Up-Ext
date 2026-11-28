export function format_digest_creation_time(date_input: Date | string): string {
    if (!date_input)
        return "";
    const date: Date = typeof date_input === "string" ? new Date(date_input) : date_input;
    const map = new Map<number, string>([
        [0, "Января"],
        [1, "Февраля"],
        [2, "Марта"],
        [3, "Апреля"],
        [4, "Майя"],
        [5, "Июня"],
        [6, "Июля"],
        [7, "Августа"],
        [8, "Сентября"],
        [9, "Октября"],
        [10, "Ноября"],
        [11, "Декабря"],
    ]);
    const month: string | undefined = map.get(date.getMonth());
    if (month === undefined)
        return "";
    return `${date.getDate()} ${month} : ${date.getHours()} часов ${date.getMinutes()} минут`;
}
