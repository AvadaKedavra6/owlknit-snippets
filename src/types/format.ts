/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import { FunctionParameter, FunctionType, LuauType, TableType, visibleParameters } from "./types";

const maximumDepth = 3;
const maximumInlineProperties = 6;

export function formatType(type: LuauType, depth = 0): string {
    switch (type.kind) {
        case "primitive":
            return type.name;

        case "named": {
            const name = type.prefix ? `${type.prefix}.${type.name}` : type.name;

            if (type.arguments.length === 0) {
                return name;
            }

            return `${name}<${type.arguments.map((argument) => formatType(argument, depth + 1)).join(", ")}>`;
        }

        case "literal":
            return typeof type.value === "string" ? `"${type.value}"` : String(type.value);

        case "table":
            return formatInlineTable(type, depth);

        case "array":
            return `{ ${formatType(type.element, depth + 1)} }`;

        case "function":
            return `(${formatParameterList(type.parameters, type.variadic, depth)}) -> ${formatReturnTypes(type, depth)}`;

        case "union":
            return type.types.map((member) => wrapIfComplex(member, depth)).join(" | ");

        case "intersection":
            return type.types.map((member) => wrapIfComplex(member, depth)).join(" & ");

        case "optional": {
            const inner = type.type;
            const text = formatType(inner, depth);

            return inner.kind === "union" || inner.kind === "function" || inner.kind === "intersection" ? `(${text})?` : `${text}?`;
        }
    }
}

export function formatParameterList(parameters: FunctionParameter[], variadic: LuauType | undefined, depth = 0): string {
    const parts = parameters.map((parameter) => {
        const isUntyped = parameter.type.kind === "primitive" && parameter.type.name === "unknown";

        if (parameter.name && isUntyped) {
            return parameter.name;
        }

        const type = formatType(parameter.type, depth + 1);
        return parameter.name ? `${parameter.name}: ${type}` : type;
    });

    if (variadic) {
        parts.push(`...${formatType(variadic, depth + 1)}`);
    }

    return parts.join(", ");
}

export function formatReturnTypes(type: FunctionType, depth = 0): string {
    const parts = type.returns.map((returned) => formatType(returned, depth + 1));

    if (type.returnsVariadic) {
        parts.push(`...${formatType(type.returnsVariadic, depth + 1)}`);
    }

    if (parts.length === 0) {
        return "()";
    }

    const isSingleValue = parts.length === 1 && (type.returnsVariadic !== undefined || type.returns[0].kind !== "function");

    return isSingleValue ? parts[0] : `(${parts.join(", ")})`;
}

export function formatFunctionSignature(displayName: string, type: FunctionType, calledAsMethod: boolean): string {
    const parameters = visibleParameters(type, calledAsMethod);
    const returns = type.returns.length > 0 || type.returnsVariadic ? `: ${formatReturnTypes(type)}` : "";

    return `function ${displayName}(${formatParameterList(parameters, type.variadic)})${returns}`;
}

export function formatTableDefinition(name: string, table: TableType): string {
    const lines = [`type ${name} = {`];

    for (const property of table.properties.values()) {
        lines.push(`    ${property.name}: ${formatType(property.type, 1)},`);
    }

    if (table.indexer) {
        lines.push(`    [${formatType(table.indexer.key, 1)}]: ${formatType(table.indexer.value, 1)},`);
    }

    lines.push("}");

    return lines.join("\n");
}

function formatInlineTable(table: TableType, depth: number): string {
    if (table.name) {
        return table.name;
    }

    if (depth >= maximumDepth) {
        return "{...}";
    }

    const entries = [...table.properties.values()].map((property) => `${property.name}: ${formatType(property.type, depth + 1)}`);

    if (table.indexer) {
        entries.push(`[${formatType(table.indexer.key, depth + 1)}]: ${formatType(table.indexer.value, depth + 1)}`);
    }

    if (entries.length === 0) {
        return "{}";
    }

    if (entries.length > maximumInlineProperties) {
        return `{ ${entries.slice(0, maximumInlineProperties).join(", ")}, ... }`;
    }

    return `{ ${entries.join(", ")} }`;
}

function wrapIfComplex(type: LuauType, depth: number): string {
    const text = formatType(type, depth);
    return type.kind === "function" ? `(${text})` : text;
}