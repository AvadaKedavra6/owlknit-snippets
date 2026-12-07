/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import {
    CompletionItem,
    CompletionItemKind,
    CompletionItemTag,
    InsertTextFormat,
    MarkupKind,
    TextEdit,
} from "vscode-languageserver";
import { cursorContext } from "../analysis/cursor";
import { candidatesFor } from "../analysis/names";
import { Expression, StringExpression, TableExpression } from "../luau/ast";
import { formatParameterList, formatReturnTypes, formatType } from "../types/format";
import { FunctionType, LuauType, Property, isMethod, isRequired, isUnknown, visibleParameters } from "../types/types";
import { FeatureContext, rangeOf } from "./context";
import { documentationMarkdown, moduleSummary, propertyMarkdown } from "./markdown";

const triggerParameterHints = { title: "Trigger Parameter Hints", command: "editor.action.triggerParameterHints" };

export function provideCompletions(context: FeatureContext, offset: number): CompletionItem[] {
    const cursor = cursorContext(context.analysis, offset);

    switch (cursor.kind) {
        case "string":
            return stringCompletions(context, cursor.literal);

        case "member":
            return memberCompletions(context, cursor.object, cursor.indexer);

        case "methodName":
            return hookCompletions(context, cursor.owner, cursor.hasParentheses);

        case "tableKey":
            return tableKeyCompletions(context, cursor.table);

        case "identifier":
            return autoImportCompletions(context, offset, cursor.prefix);

        default:
            return [];
    }
}

function memberCompletions(context: FeatureContext, object: Expression, indexer: "." | ":"): CompletionItem[] {
    const { analysis } = context;
    const objectType = analysis.inference.typeOf(object);

    if (isUnknown(objectType)) {
        return [];
    }

    const objectName = analysis.textOf(object).replace(/\s+/g, "");
    const calledAsMethod = indexer === ":";
    const items: CompletionItem[] = [];

    for (const property of analysis.registry.properties(objectType)) {
        if (isMethod(property.type) !== calledAsMethod) {
            continue;
        }

        items.push(memberItem(context, property, `${objectName}${indexer}${property.name}`, calledAsMethod));
    }

    return items;
}

function memberItem(context: FeatureContext, property: Property, displayName: string, calledAsMethod: boolean): CompletionItem {
    const { analysis } = context;
    const type = property.type;
    const documentation = propertyMarkdown(displayName, property, calledAsMethod, analysis.registry);
    const isWrongSide = property.documentation.side !== undefined && analysis.side !== undefined && property.documentation.side !== analysis.side;

    const item: CompletionItem = {
        label: property.name,
        kind: completionKindOf(type),
        documentation: { kind: MarkupKind.Markdown, value: documentation },
        sortText: `${isWrongSide ? "9" : "1"}_${property.name}`,
        tags: property.documentation.deprecated ? [CompletionItemTag.Deprecated] : undefined,
    };

    if (type.kind === "function") {
        const parameters = visibleParameters(type, calledAsMethod);

        item.labelDetails = {
            detail: `(${formatParameterList(parameters, type.variadic)})`,
            description: formatReturnTypes(type),
        };

        item.insertTextFormat = InsertTextFormat.Snippet;

        if (parameters.length === 0 && !type.variadic) {
            item.insertText = `${property.name}()`;
        } else {
            item.insertText = `${property.name}($0)`;
            item.command = triggerParameterHints;
        }
    } else {
        item.labelDetails = { description: formatType(type) };
    }

    if (isWrongSide) {
        item.labelDetails = { ...item.labelDetails, description: `${property.documentation.side} only` };
    }

    return item;
}

function hookCompletions(context: FeatureContext, owner: Expression, hasParentheses: boolean): CompletionItem[] {
    const { analysis } = context;
    const ownerType = analysis.inference.typeOf(owner);
    const origin = analysis.host.moduleTypes.originOf(ownerType);

    if (!origin) {
        return [];
    }

    const existing = new Set((origin.module ?? origin.component)?.methods.map((method) => method.name));
    const hooks = analysis.inference.hookProperties(origin.module, origin.component);
    const items: CompletionItem[] = [];

    for (const hook of hooks) {
        if (existing.has(hook.name) || hook.type.kind !== "function") {
            continue;
        }

        items.push(hookItem(hook.name, hook.type, documentationMarkdown(hook.documentation), hasParentheses));
    }

    for (const hook of analysis.project.hooks()) {
        if (existing.has(hook.name)) {
            continue;
        }

        const type: FunctionType = { kind: "function", parameters: [{ name: "self", type: ownerType }], variadic: undefined, returns: [], returnsVariadic: undefined };
        items.push(hookItem(hook.name, type, hook.description || "Custom hook.", hasParentheses, true));
    }

    return items;
}

function hookItem(name: string, type: FunctionType, documentation: string, hasParentheses: boolean, isCustom = false): CompletionItem {
    const parameters = visibleParameters(type, true);
    const signature = parameters.map((parameter) => `${parameter.name}: ${formatType(parameter.type)}`).join(", ");
    const body = isCustom ? "...: any" : signature;

    return {
        label: name,
        kind: CompletionItemKind.Method,
        labelDetails: { detail: `(${body})`, description: isCustom ? "custom hook" : "hook" },
        documentation: { kind: MarkupKind.Markdown, value: documentation },
        insertTextFormat: InsertTextFormat.Snippet,
        insertText: hasParentheses ? name : `${name}(${escapeSnippet(body)})\n\t$0\nend`,
        sortText: `0_${name}`,
    };
}

function tableKeyCompletions(context: FeatureContext, table: TableExpression): CompletionItem[] {
    const { analysis } = context;
    const expected = analysis.inference.expectedTypeOf(table);

    if (!expected) {
        return [];
    }

    const present = new Set(table.fields.flatMap((field) => (field.kind === "NamedField" ? [field.key.name] : [])));
    const items: CompletionItem[] = [];

    for (const property of analysis.registry.properties(expected)) {
        if (present.has(property.name)) {
            continue;
        }

        const required = isRequired(property.type);

        items.push({
            label: property.name,
            kind: CompletionItemKind.Property,
            labelDetails: { description: required ? `${formatType(property.type)} (required)` : formatType(property.type) },
            documentation: { kind: MarkupKind.Markdown, value: documentationMarkdown(property.documentation) },
            insertTextFormat: InsertTextFormat.Snippet,
            insertText: `${property.name} = ${valueSnippet(context, property.type)},`,
            sortText: `${required ? "0" : "1"}_${property.name}`,
        });
    }

    return items;
}

function stringCompletions(context: FeatureContext, literal: StringExpression): CompletionItem[] {
    const { analysis, document } = context;
    const expected = analysis.inference.expectedTypeOf(literal);

    if (!expected) {
        return [];
    }

    const expectation = analysis.registry.stringExpectation(expected);
    const range = rangeOf(document, { start: literal.contentStart, end: literal.contentEnd });
    const items: CompletionItem[] = [];

    for (const value of expectation.literals) {
        items.push({
            label: value,
            kind: CompletionItemKind.EnumMember,
            textEdit: TextEdit.replace(range, value),
            sortText: `0_${value}`,
        });
    }

    for (const typeName of expectation.names) {
        for (const candidate of candidatesFor(typeName, analysis.project)) {
            const module = typeName === "ServiceName" || typeName === "ControllerName"
                ? analysis.project.findModule(typeName === "ServiceName" ? "Service" : "Controller", candidate.name)
                : undefined;

            items.push({
                label: candidate.name,
                kind: typeName === "SchemaType" ? CompletionItemKind.TypeParameter : CompletionItemKind.Module,
                labelDetails: { description: candidate.detail },
                documentation: module ? { kind: MarkupKind.Markdown, value: moduleSummary(module) } : undefined,
                textEdit: TextEdit.replace(range, candidate.name),
                sortText: `1_${candidate.name}`,
            });
        }
    }

    return items;
}

function autoImportCompletions(context: FeatureContext, offset: number, prefix: string): CompletionItem[] {
    const { analysis, settings } = context;

    if (!settings.completion.autoImport || prefix.length === 0 || !"owl".startsWith(prefix.toLowerCase())) {
        return [];
    }

    if (analysis.scopes.lookup("Owl", offset)) {
        return [];
    }

    const statements = analysis.chunk.block.statements;
    const hasReplicatedStorage = analysis.scopes.lookup("ReplicatedStorage", offset) !== undefined;
    let insertAfter = -1;

    for (const statement of statements) {
        const isServiceLine = statement.kind === "Local" && /GetService|require/.test(analysis.textOf(statement));

        if (!isServiceLine || statement.start > offset) {
            break;
        }

        insertAfter = statement.end;
    }

    const lines: string[] = [];

    if (!hasReplicatedStorage) {
        lines.push(`local ReplicatedStorage = game:GetService("ReplicatedStorage")`);
    }

    lines.push(`local Owl = require(ReplicatedStorage.${settings.packagePath})`);

    const document = context.document;
    const firstStatement = statements[0];
    const insertLine = insertAfter >= 0
        ? document.positionAt(insertAfter).line + 1
        : firstStatement && firstStatement.start <= offset ? document.positionAt(firstStatement.start).line : 0;

    const text = insertAfter >= 0 ? lines.join("\n") + "\n" : lines.join("\n") + "\n\n";

    return [
        {
            label: "Owl",
            kind: CompletionItemKind.Module,
            labelDetails: { description: `require(ReplicatedStorage.${settings.packagePath})` },
            detail: "Auto import OwlKnit",
            documentation: { kind: MarkupKind.Markdown, value: "Adds the `require` line of OwlKnit at the top of the file." },
            additionalTextEdits: [TextEdit.insert({ line: insertLine, character: 0 }, text)],
            sortText: "0_Owl",
        },
    ];
}

function completionKindOf(type: LuauType): CompletionItemKind {
    if (type.kind === "function") {
        return isMethod(type) ? CompletionItemKind.Method : CompletionItemKind.Function;
    }

    if (type.kind === "named" && /Signal$/.test(type.name)) {
        return CompletionItemKind.Event;
    }

    if (type.kind === "named" || type.kind === "table") {
        return CompletionItemKind.Module;
    }

    return CompletionItemKind.Field;
}

function valueSnippet(context: FeatureContext, type: LuauType): string {
    const registry = context.analysis.registry;
    const inner = type.kind === "optional" ? type.type : type;
    const strings = registry.stringExpectation(inner);

    if (strings.literals.length > 0 && !strings.acceptsAnyString) {
        return `"\${1|${strings.literals.join(",")}|}"`;
    }

    if (strings.names.length > 0 || (strings.acceptsAnyString && inner.kind === "primitive" && inner.name === "string")) {
        return `"$1"`;
    }

    const resolved = registry.resolve(inner);

    if (resolved.kind === "primitive") {
        if (resolved.name === "boolean") {
            return "${1|true,false|}";
        }

        if (resolved.name === "number") {
            return "${1:0}";
        }
    }

    const fn = registry.functionOf(inner);

    if (fn && resolved.kind === "function") {
        const parameters = fn.parameters.map((parameter) => parameter.name ?? "value").join(", ");
        return `function(${escapeSnippet(parameters)})\n\t$0\nend`;
    }

    if (registry.tables(inner).length > 0 || registry.arrays(inner).length > 0) {
        return "{ $1 }";
    }

    return "$1";
}

function escapeSnippet(text: string): string {
    return text.replace(/[$}\\]/g, (match) => `\\${match}`);
}