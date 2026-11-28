export interface DigestCategoryProps {
    header: string;
    content: string;
    is_open?: boolean;
}

export function create_digest_category_element(props: DigestCategoryProps): HTMLElement {
    const container: HTMLDivElement = document.createElement("div");
    container.className = "scu-digest-category_container";
    if (props.is_open) {
        container.classList.add("scu-digest-category_open");
    }

    const header: HTMLDivElement = document.createElement("div");
    header.className = "scu-digest-category_header";

    const header_text: HTMLParagraphElement = document.createElement("p");
    header_text.className = "scu-digest-category_header_text";
    header_text.textContent = props.header;

    const arrow_svg: SVGSVGElement = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    arrow_svg.setAttribute("class", "scu-digest-category_header_arrow" + (props.is_open ? " scu-digest-category_header_arrow_open" : ""));
    arrow_svg.setAttribute("width", "16");
    arrow_svg.setAttribute("height", "16");
    arrow_svg.setAttribute("viewBox", "0 0 24 24");
    arrow_svg.setAttribute("fill", "none");
    arrow_svg.setAttribute("stroke", "currentColor");
    arrow_svg.setAttribute("stroke-width", "2.5");
    arrow_svg.setAttribute("stroke-linecap", "round");
    arrow_svg.setAttribute("stroke-linejoin", "round");

    const polyline: SVGPolylineElement = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    polyline.setAttribute("points", "6 9 12 15 18 9");
    arrow_svg.appendChild(polyline);

    header.appendChild(header_text);
    header.appendChild(arrow_svg);

    const content_wrapper: HTMLDivElement = document.createElement("div");
    content_wrapper.className = "scu-digest-category_content";

    const content_text: HTMLParagraphElement = document.createElement("p");
    content_text.className = "scu-digest-category_content_text";
    content_text.textContent = props.content;

    content_wrapper.appendChild(content_text);

    container.appendChild(header);
    container.appendChild(content_wrapper);

    container.addEventListener("click", () => {
        const is_open: boolean = container.classList.toggle("scu-digest-category_open");
        arrow_svg.classList.toggle("scu-digest-category_header_arrow_open", is_open);
    });

    return container;
}

export class DigestCategory {
    private props: DigestCategoryProps;
    private element: HTMLElement | null = null;

    constructor(props: DigestCategoryProps) {
        this.props = props;
    }

    render(parent?: HTMLElement): HTMLElement {
        this.element = create_digest_category_element(this.props);
        if (parent) {
            parent.appendChild(this.element);
        }
        return this.element;
    }

    getElement(): HTMLElement | null {
        return this.element;
    }
}
