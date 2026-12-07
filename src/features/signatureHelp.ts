/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import { MarkupKind, ParameterInformation, SignatureHelp } from "vscode-languageserver";
import { DocumentAnalysis } from "../analysis/document";
import { CallExpression, walk } from "../luau/ast";
import { firstTokenFrom } from "../luau/tokens";
import { formatReturnTypes, formatType } from "../types/format";
import { emptyDocumentation, isUnknown } from "../types/types";
import { FeatureContext } from "./context";
import { documentationMarkdown, typeExpansions } from "./markdown";

export function provideSignatureHelp(context: FeatureContext, offset: number): SignatureHelp | undefined {
    const { analysis } = context;
    const call = callAround(analysis, offset);

    if (!call) {
        return undefined;
    }

    const callee = analysis.inference.calleeOf(call);

    if (!callee) {
        return undefined;
    }

    const parameters: ParameterInformation[] = [];
    const documentation = callee.resolution?.property.documentation ?? emptyDocumentation();
    let label = `${callee.displayName}(`;

    callee.parameters.forEach((parameter, index) => {
        if (index > 0) {
            label += ", ";
        }

        const text = parameter.name && !isUnknown(parameter.type) ? `${parameter.name}: ${formatType(parameter.type)}` : parameter.name ?? formatType(parameter.type);
        const start = label.length;
        label += text;

        const details = [documentation.parameters.get(parameter.name ?? ""), typeExpansions(analysis.registry, [parameter.type])]
            .filter((part): part is string => Boolean(part));

        parameters.push({
            label: [start, label.length],
            documentation: details.length > 0 ? { kind: MarkupKind.Markdown, value: details.join("\n\n") } : undefined,
        });
    });

    if (callee.type.variadic) {
        const start = label.length + (callee.parameters.length > 0 ? 2 : 0);
        label += `${callee.parameters.length > 0 ? ", " : ""}...${formatType(callee.type.variadic)}`;

        const variadicDocumentation = documentation.parameters.get("...");

        parameters.push({
            label: [start, label.length],
            documentation: variadicDocumentation ? { kind: MarkupKind.Markdown, value: variadicDocumentation } : undefined,
        });
    }

    label += `): ${formatReturnTypes(callee.type)}`;

    const commasBefore = call.commas.filter((comma) => comma < offset).length;
    const activeParameter = Math.min(commasBefore, Math.max(parameters.length - 1, 0));
    const summary = documentationMarkdown({ ...documentation, parameters: new Map() });

    return {
        signatures: [
            {
                label,
                documentation: summary ? { kind: MarkupKind.Markdown, value: summary } : undefined,
                parameters,
                activeParameter,
            },
        ],
        activeSignature: 0,
        activeParameter,
    };
}

function callAround(analysis: DocumentAnalysis, offset: number): CallExpression | undefined {
    let best: CallExpression | undefined;
    const tokens = analysis.chunk.tokens;

    walk(analysis.chunk.block, (node) => {
        if (node.start > offset) {
            return false;
        }

        if (node.kind !== "Call" || node.style !== "parentheses" || node.argumentsStart >= offset) {
            return undefined;
        }

        const closesAt = node.argumentsEnd ?? tokens[firstTokenFrom(tokens, node.end)].start;

        if (offset <= closesAt && (!best || node.argumentsStart > best.argumentsStart)) {
            best = node;
        }

        return undefined;
    });

    return best;
}