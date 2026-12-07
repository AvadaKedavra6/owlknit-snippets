/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

export function editDistance(first: string, second: string): number {
    const left = first.toLowerCase();
    const right = second.toLowerCase();
    let previousRow = Array.from({ length: right.length + 1 }, (_, index) => index);

    for (let row = 1; row <= left.length; row++) {
        const currentRow = [row];

        for (let column = 1; column <= right.length; column++) {
            const substitution = previousRow[column - 1] + (left[row - 1] === right[column - 1] ? 0 : 1);
            currentRow.push(Math.min(previousRow[column] + 1, currentRow[column - 1] + 1, substitution));
        }

        previousRow = currentRow;
    }

    return previousRow[right.length];
}

export function closestMatch(word: string, candidates: string[], maximumDistance = 3): string | undefined {
    let best: string | undefined;
    let bestDistance = Infinity;

    for (const candidate of candidates) {
        const distance = editDistance(word, candidate);

        if (distance < bestDistance && distance <= maximumDistance) {
            best = candidate;
            bestDistance = distance;
        }
    }

    return best;
}

export function joinList(values: string[], conjunction: "and" | "or"): string {
    if (values.length <= 1) {
        return values.join("");
    }

    return `${values.slice(0, -1).join(", ")} ${conjunction} ${values[values.length - 1]}`;
}