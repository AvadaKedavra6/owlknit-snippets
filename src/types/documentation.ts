/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import { Chunk } from "../luau/ast";
import { Comment } from "../luau/lexer";
import { Documentation, emptyDocumentation } from "./types";

export function documentationBefore(chunk: Chunk, offset: number): Documentation {
    return parseDocumentation(docCommentsBefore(chunk, offset).map((comment) => comment.text));
}

export function docCommentsBefore(chunk: Chunk, offset: number): Comment[] {
    const comments = chunk.comments;
    const collected: Comment[] = [];

    let index = lastCommentBefore(comments, offset);
    let boundary = offset;

    while (index >= 0) {
        const comment = comments[index];
        const between = chunk.source.slice(comment.end, boundary);

        if (!comment.isDocumentation || between.trim() !== "" || countLineBreaks(between) > 1) {
            break;
        }

        collected.unshift(comment);
        boundary = comment.start;
        index--;
    }

    return collected;
}

export function parseDocumentation(lines: string[]): Documentation {
    const documentation = emptyDocumentation();
    const summary: string[] = [];

    for (const rawLine of lines) {
        const line = rawLine.replace(/^---\s?/, "").trimEnd();
        const tag = /^@(\w+)\s*(.*)$/.exec(line.trim());

        if (!tag) {
            summary.push(line);
            continue;
        }

        const [, name, value] = tag;

        switch (name) {
            case "param": {
                const parameter = /^(\.\.\.|[A-Za-z_]\w*)\s*(.*)$/.exec(value);

                if (parameter) {
                    documentation.parameters.set(parameter[1], parameter[2]);
                }

                break;
            }
            case "server":
            case "client":
                documentation.side = name;
                break;
            case "deprecated":
                documentation.deprecated = true;
                break;
            case "docs":
                documentation.docs = value;
                break;
            case "intrinsic":
                documentation.intrinsic = value;
                break;
            case "fires":
                documentation.fires = value;
                break;
            default:
                summary.push(line);
        }
    }

    documentation.summary = summary.join("\n").trim();

    return documentation;
}

function lastCommentBefore(comments: Comment[], offset: number): number {
    let low = 0;
    let high = comments.length - 1;
    let found = -1;

    while (low <= high) {
        const middle = (low + high) >> 1;

        if (comments[middle].end <= offset) {
            found = middle;
            low = middle + 1;
        } else {
            high = middle - 1;
        }
    }

    return found;
}

function countLineBreaks(text: string): number {
    return text.split("\n").length - 1;
}