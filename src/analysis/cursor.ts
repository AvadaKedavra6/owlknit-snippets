/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import { Expression, MemberExpression, Node, StringExpression, TableExpression, childrenOf } from "../luau/ast";
import { Token } from "../luau/lexer";
import { tokenIndexBefore } from "../luau/tokens";
import { DocumentAnalysis } from "./document";

export type CursorContext =
    | { kind: "string"; literal: StringExpression }
    | { kind: "member"; object: Expression; indexer: "." | ":"; replaceStart: number }
    | { kind: "methodName"; owner: Expression; replaceStart: number; hasParentheses: boolean }
    | { kind: "tableKey"; table: TableExpression; replaceStart: number }
    | { kind: "identifier"; prefix: string; replaceStart: number }
    | { kind: "none" };

export function cursorContext(analysis: DocumentAnalysis, offset: number): CursorContext {
    const chunk = analysis.chunk;

    if (isInsideComment(analysis, offset)) {
        return { kind: "none" };
    }

    const literal = stringAt(analysis, offset);

    if (literal) {
        return { kind: "string", literal };
    }

    const tokens = chunk.tokens;
    let index = tokenIndexBefore(tokens, offset);
    let replaceStart = offset;
    let prefix = "";

    const touching = tokens[index];

    if (touching && touching.end === offset && (touching.kind === "name" || touching.kind === "keyword")) {
        replaceStart = touching.start;
        prefix = touching.value;
        index--;
    }

    const previous: Token | undefined = tokens[index];

    if (previous?.kind === "string" || previous?.kind === "number") {
        return { kind: "none" };
    }

    if (previous?.kind === "symbol" && (previous.value === "." || previous.value === ":")) {
        return memberContext(analysis, previous, replaceStart);
    }

    if (previous?.kind === "symbol" && ["{", ",", ";"].includes(previous.value)) {
        const table = tableAtKeyPosition(analysis, offset, previous);

        if (table) {
            return { kind: "tableKey", table, replaceStart };
        }
    }

    if (previous?.kind === "keyword" && (previous.value === "function" || previous.value === "local")) {
        return { kind: "none" };
    }

    return { kind: "identifier", prefix, replaceStart };
}

export function stringAt(analysis: DocumentAnalysis, offset: number): StringExpression | undefined {
    const path = analysis.pathAt(offset);
    const last = path[path.length - 1];

    if (last?.kind !== "String") {
        return undefined;
    }

    const insideContent = last.contentStart <= offset && (offset < last.end || !last.closed);
    return insideContent ? last : undefined;
}

export function findMemberByIndexer(root: Node, indexerStart: number): { member: MemberExpression; parent: Node | undefined } | undefined {
    let found: { member: MemberExpression; parent: Node | undefined } | undefined;

    const visit = (node: Node, parent: Node | undefined): void => {
        if (found || node.start > indexerStart || node.end < indexerStart) {
            return;
        }

        if (node.kind === "Member" && node.indexerStart === indexerStart) {
            found = { member: node, parent };
            return;
        }

        for (const child of childrenOf(node)) {
            visit(child, node);
        }
    };

    visit(root, undefined);

    return found;
}

function memberContext(analysis: DocumentAnalysis, indexerToken: Token, replaceStart: number): CursorContext {
    const result = findMemberByIndexer(analysis.chunk.block, indexerToken.start);

    if (!result) {
        return { kind: "none" };
    }

    const { member, parent } = result;
    const isDeclarationName = parent?.kind === "FunctionDeclaration" && parent.target === member;

    if (isDeclarationName) {
        const hasParentheses = analysis.source.slice(member.property.end).trimStart().startsWith("(");
        return { kind: "methodName", owner: member.object, replaceStart, hasParentheses: hasParentheses && member.property.name !== "" };
    }

    return { kind: "member", object: member.object, indexer: member.indexer, replaceStart };
}

function tableAtKeyPosition(analysis: DocumentAnalysis, offset: number, previous: Token): TableExpression | undefined {
    const path = analysis.pathAt(offset);

    for (let index = path.length - 1; index >= 0; index--) {
        const node = path[index];

        if (node.kind === "Table") {
            return node.start <= previous.start ? node : undefined;
        }

        if (node.kind === "Call" && node.argumentsStart <= previous.start) {
            return undefined;
        }

        if (node.kind === "Function" || (node.kind === "NamedField" && node.value.start <= previous.start)) {
            return undefined;
        }
    }

    return undefined;
}

function isInsideComment(analysis: DocumentAnalysis, offset: number): boolean {
    return analysis.chunk.comments.some((comment) => comment.start < offset && offset <= comment.end);
}