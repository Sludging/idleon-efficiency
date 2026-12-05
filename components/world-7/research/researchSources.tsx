import { useRef, type KeyboardEvent } from "react";

export function useResearchTooltipScroll() {
    const ref = useRef<HTMLDivElement>(null);
    const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
        const body = ref.current;
        if (!body || event.altKey || event.ctrlKey || event.metaKey) return;

        // Keep focus on the trigger because Grommet closes its Tip when the trigger loses focus.
        switch (event.key) {
            case "ArrowDown": body.scrollTop += 40; break;
            case "ArrowUp": body.scrollTop -= 40; break;
            case "PageDown": body.scrollTop += body.clientHeight; break;
            case "PageUp": body.scrollTop -= body.clientHeight; break;
            case "Home": body.scrollTop = 0; break;
            case "End": body.scrollTop = body.scrollHeight; break;
            default: return;
        }
        event.preventDefault();
    };
    return { ref, onKeyDown };
}
