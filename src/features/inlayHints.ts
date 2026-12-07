/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import { InlayHint, InlayHintKind } from "vscode-languageserver";
import { DocumentAnalysis } from "../analysis/document";
import { CallExpression, Expression, FunctionExpression, LocalStatement, Span, walk } from "../luau/ast";
import { formatType } from "../types/format";
import { LuauType, isUnknown } from "../types/types";
import { FeatureContext } from "./context";

const literalKinds = new Set(["String", "Number", "Boolean", "Nil", "Table"]);

export function provideInlayHints(context: FeatureContext, range: Span): InlayHint[] {
    const { analysis, settings } = context;
    const hints: InlayHint[] = [];

    walk(analysis.chunk.block, (node) => {
        if (node.end < range.start || node.start > range.end) {
            return false;
        }

        if (node.kind === "Call" && settings.inlayHints.parameterNames !== "none") {
            hints.push(...parameterNameHints(context, node));
        }

        if (node.kind === "Local" && settings.inlayHints.variableTypes) {
            hints.push(...variableTypeHints(context, node));
        }

        if (node.kind === "Function" && settings.inlayHints.parameterTypes) {
            hints.push(...parameterTypeHints(context, node));
        }

        return undefined;
    });

    return hints;
}

function parameterNameHints(context: FeatureContext, call: CallExpression): InlayHint[] {
    const { analysis, document, settings } = context;
    const callee = analysis.inference.calleeOf(call);

    if (!callee?.resolution || callee.parameters.length < 2) {
        return [];
    }

    const hints: InlayHint[] = [];

    call.arguments.forEach((argument, index) => {
        const name = callee.parameters[index]?.name;

        if (!name || name === "self" || argument.kind === "Error") {
            return;
        }

        if (settings.inlayHints.parameterNames === "literals" && !literalKinds.has(argument.kind)) {
            return;
        }

        if (argument.kind === "Name" && argument.name.toLowerCase() === name.toLowerCase()) {
            return;
        }

        hints.push({
            position: document.positionAt(argument.start),
            label: `${name}:`,
            kind: InlayHintKind.Parameter,
            paddingRight: true,
        });
    });

    return hints;
}

function variableTypeHints(context: FeatureContext, statement: LocalStatement): InlayHint[] {
    const { analysis, document } = context;
    const hints: InlayHint[] = [];

    statement.bindings.forEach((binding, index) => {
        const value = statement.values[index];

        if (binding.type || !value) {
            return;
        }

        const type = analysis.inference.typeOf(value);

        if (!isWorthShowing(analysis, type, value)) {
            return;
        }

        hints.push({
            position: document.positionAt(binding.name.end),
            label: `: ${formatType(type)}`,
            kind: InlayHintKind.Type,
        });
    });

    return hints;
}

function parameterTypeHints(context: FeatureContext, fn: FunctionExpression): InlayHint[] {
    const { analysis, document } = context;
    const hints: InlayHint[] = [];

    fn.parameters.forEach((parameter, index) => {
        if (parameter.type || parameter.name.name === "self" || parameter.name.name === "_") {
            return;
        }

        const type = analysis.inference.contextualParameterType(fn, index);

        if (!type || isUnknown(type) || type.kind === "function") {
            return;
        }

        hints.push({
            position: document.positionAt(parameter.name.end),
            label: `: ${formatType(type)}`,
            kind: InlayHintKind.Type,
        });
    });

    return hints;
}

function isWorthShowing(analysis: DocumentAnalysis, type: LuauType, value: Expression): boolean {
    if (value.kind !== "Call" && value.kind !== "Member" && value.kind !== "Index") {
        return false;
    }

    switch (type.kind) {
        case "table":
            return type.name !== undefined || analysis.host.moduleTypes.originOf(type) !== undefined;
        case "named":
            return true;
        case "optional":
            return isWorthShowing(analysis, type.type, value);
        default:
            return false;
    }
}