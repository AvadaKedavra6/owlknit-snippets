/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import { Token } from "./lexer";

export function firstTokenFrom(tokens: Token[], offset: number): number {
    let low = 0;
    let high = tokens.length - 1;

    while (low < high) {
        const middle = (low + high) >> 1;

        if (tokens[middle].start < offset) {
            low = middle + 1;
        } else {
            high = middle;
        }
    }

    return low;
}

export function tokenIndexBefore(tokens: Token[], offset: number): number {
    let low = 0;
    let high = tokens.length - 1;
    let found = -1;

    while (low <= high) {
        const middle = (low + high) >> 1;

        if (tokens[middle].end <= offset && tokens[middle].kind !== "eof") {
            found = middle;
            low = middle + 1;
        } else {
            high = middle - 1;
        }
    }

    return found;
}

export function tokenContaining(tokens: Token[], offset: number): Token | undefined {
    const index = tokenIndexBefore(tokens, offset + 1);
    const token = tokens[index];
    return token && token.start <= offset && offset <= token.end ? token : undefined;
}