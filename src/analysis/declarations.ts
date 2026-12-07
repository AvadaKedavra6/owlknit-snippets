/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import {
    CallExpression,
    Chunk,
    Expression,
    FunctionExpression,
    Node,
    Span,
    StringExpression,
    TableExpression,
    walk,
} from "../luau/ast";
import { documentationBefore } from "../types/documentation";
import { Documentation } from "../types/types";

export type ModuleKind = "Service" | "Controller";
export type ClientMemberKind = "Signal" | "Property" | "Function";
export type ComponentSide = "Server" | "Client" | "Shared";

export interface ClientMember {
    name: string;
    kind: ClientMemberKind;
    validated: boolean;
    key: Span;
    value: Expression | undefined;
    function: FunctionExpression | undefined;
}

export interface ModuleMethod {
    name: string;
    isMethod: boolean;
    nameSpan: Span;
    function: FunctionExpression;
    documentation: Documentation;
}

export interface ModuleField {
    name: string;
    nameSpan: Span;
    value: Expression;
}

export interface NamedReference {
    name: string;
    span: Span;
}

export interface OwlModule {
    kind: ModuleKind;
    uri: string;
    name: string;
    nameSpan: Span;
    variable: string | undefined;
    call: CallExpression;
    config: TableExpression;
    clientTable: TableExpression | undefined;
    clientMembers: ClientMember[];
    methods: ModuleMethod[];
    fields: ModuleField[];
    dependencies: NamedReference[];
    documentation: Documentation;
}

export interface OwlComponent {
    uri: string;
    tag: string;
    tagSpan: Span;
    side: ComponentSide | undefined;
    variable: string | undefined;
    call: CallExpression;
    config: TableExpression;
    methods: ModuleMethod[];
    fields: ModuleField[];
    documentation: Documentation;
}

export interface CustomHook {
    uri: string;
    name: string;
    nameSpan: Span;
    description: string;
}

export interface FileDeclarations {
    uri: string;
    modules: OwlModule[];
    components: OwlComponent[];
    hooks: CustomHook[];
    startCalls: CallExpression[];
    returnsSomething: boolean;
}

export function collectDeclarations(chunk: Chunk, uri: string): FileDeclarations {
    const declarations: FileDeclarations = {
        uri,
        modules: [],
        components: [],
        hooks: [],
        startCalls: [],
        returnsSomething: chunk.block.statements.some((statement) => statement.kind === "Return" && statement.values.length > 0),
    };

    walk(chunk.block, (node, parent) => {
        if (node.kind !== "Call") {
            return;
        }

        const name = calleeName(node);

        if (name === "CreateService" || name === "CreateController") {
            const module = readModule(chunk, uri, node, parent, name === "CreateService" ? "Service" : "Controller");

            if (module) {
                declarations.modules.push(module);
            }
        } else if (name === "new" && isComponentLibrary(node.callee)) {
            const component = readComponent(chunk, uri, node, parent);

            if (component) {
                declarations.components.push(component);
            }
        } else if (name === "Define" && memberObjectName(node.callee) === "Hooks") {
            const hook = readHook(uri, node);

            if (hook) {
                declarations.hooks.push(hook);
            }
        } else if (name === "Start" && /^Owl/.test(memberObjectName(node.callee) ?? "")) {
            declarations.startCalls.push(node);
        }
    });

    const owners = [
        ...declarations.modules.map((module) => ({ variable: module.variable, methods: module.methods, fields: module.fields, module })),
        ...declarations.components.map((component) => ({ variable: component.variable, methods: component.methods, fields: component.fields, module: undefined })),
    ];

    for (const statement of chunk.block.statements) {
        if (statement.kind === "FunctionDeclaration") {
            const target = statement.target;

            if (target.kind !== "Member") {
                continue;
            }

            const owner = owners.find((candidate) => candidate.variable !== undefined && isName(target.object, candidate.variable));

            if (owner) {
                owner.methods.push({
                    name: target.property.name,
                    isMethod: target.indexer === ":",
                    nameSpan: target.property,
                    function: statement.function,
                    documentation: documentationBefore(chunk, statement.start),
                });

                if (target.indexer === ":") {
                    collectSelfFields(statement.function, owner.fields);
                }

                continue;
            }

            const clientOwner = declarations.modules.find((module) =>
                module.variable !== undefined &&
                target.object.kind === "Member" &&
                target.object.property.name === "Client" &&
                isName(target.object.object, module.variable));

            if (clientOwner) {
                clientOwner.clientMembers.push({
                    name: target.property.name,
                    kind: "Function",
                    validated: false,
                    key: target.property,
                    value: statement.function,
                    function: statement.function,
                });
            }
        } else if (statement.kind === "Assignment") {
            statement.targets.forEach((target, index) => {
                if (target.kind !== "Member" || target.indexer !== ".") {
                    return;
                }

                const owner = owners.find((candidate) => candidate.variable !== undefined && isName(target.object, candidate.variable));
                const value = statement.values[index];

                if (owner && value) {
                    addField(owner.fields, { name: target.property.name, nameSpan: target.property, value });
                }
            });
        }
    }

    return declarations;
}

export function calleeName(call: CallExpression): string | undefined {
    const callee = call.callee;

    if (callee.kind === "Member") {
        return callee.property.name;
    }

    if (callee.kind === "Name") {
        return callee.name;
    }

    return undefined;
}

export function fieldOf(table: TableExpression, key: string): Expression | undefined {
    for (const field of table.fields) {
        if (field.kind === "NamedField" && field.key.name === key) {
            return field.value;
        }
    }

    return undefined;
}

export function stringField(table: TableExpression, key: string): StringExpression | undefined {
    const value = fieldOf(table, key);
    return value?.kind === "String" ? value : undefined;
}

export function isName(expression: Expression, name: string): boolean {
    return expression.kind === "Name" && expression.name === name;
}

function memberObjectName(expression: Expression): string | undefined {
    if (expression.kind !== "Member") {
        return undefined;
    }

    const object = expression.object;

    if (object.kind === "Name") {
        return object.name;
    }

    if (object.kind === "Member") {
        return object.property.name;
    }

    return undefined;
}

function isComponentLibrary(callee: Expression): boolean {
    const objectName = memberObjectName(callee);
    return objectName !== undefined && /Component$/.test(objectName) && objectName !== "KnitComponent";
}

function variableOf(parent: Node | undefined, call: CallExpression): string | undefined {
    if (parent?.kind === "Local") {
        const index = parent.values.indexOf(call);
        return index >= 0 ? parent.bindings[index]?.name.name : undefined;
    }

    if (parent?.kind === "Assignment") {
        const index = parent.values.indexOf(call);
        const target = parent.targets[index];

        return target?.kind === "Name" ? target.name : undefined;
    }

    return undefined;
}

function firstTable(call: CallExpression): TableExpression | undefined {
    const argument = call.arguments[0];
    return argument?.kind === "Table" ? argument : undefined;
}

function readModule(chunk: Chunk, uri: string, call: CallExpression, parent: Node | undefined, kind: ModuleKind): OwlModule | undefined {
    const config = firstTable(call);
    const nameValue = config ? stringField(config, "Name") : undefined;

    if (!config || !nameValue) {
        return undefined;
    }

    const clientValue = fieldOf(config, "Client");
    const clientTable = clientValue?.kind === "Table" ? clientValue : undefined;
    const fields: ModuleField[] = [];

    for (const field of config.fields) {
        if (field.kind === "NamedField" && !["Name", "Client", "Dependencies", "Middleware"].includes(field.key.name)) {
            fields.push({ name: field.key.name, nameSpan: field.key, value: field.value });
        }
    }

    return {
        kind,
        uri,
        name: nameValue.value,
        nameSpan: { start: nameValue.contentStart, end: nameValue.contentEnd },
        variable: variableOf(parent, call),
        call,
        config,
        clientTable,
        clientMembers: clientTable ? readClientMembers(clientTable) : [],
        methods: [],
        fields,
        dependencies: readDependencies(config),
        documentation: documentationBefore(chunk, parent?.kind === "Local" || parent?.kind === "Assignment" ? parent.start : call.start),
    };
}

function readClientMembers(table: TableExpression): ClientMember[] {
    const members: ClientMember[] = [];

    for (const field of table.fields) {
        if (field.kind !== "NamedField") {
            continue;
        }

        const value = field.value;
        const member: ClientMember = { name: field.key.name, kind: "Function", validated: false, key: field.key, value, function: undefined };

        if (value.kind === "Function") {
            member.function = value;
        } else if (value.kind === "Call") {
            const name = calleeName(value);

            if (name === "CreateSignal" || name === "CreateUnreliableSignal") {
                member.kind = "Signal";
            } else if (name === "CreateProperty") {
                member.kind = "Property";
            } else if (name === "Remote") {
                member.validated = true;
                member.function = value.arguments[0]?.kind === "Function" ? value.arguments[0] : undefined;
            } else {
                continue;
            }
        } else {
            member.kind = "Property";
        }

        members.push(member);
    }

    return members;
}

function readDependencies(config: TableExpression): NamedReference[] {
    const value = fieldOf(config, "Dependencies");

    if (value?.kind !== "Table") {
        return [];
    }

    const references: NamedReference[] = [];

    for (const field of value.fields) {
        if (field.kind === "PositionalField" && field.value.kind === "String") {
            references.push({ name: field.value.value, span: { start: field.value.contentStart, end: field.value.contentEnd } });
        }
    }

    return references;
}

function readComponent(chunk: Chunk, uri: string, call: CallExpression, parent: Node | undefined): OwlComponent | undefined {
    const config = firstTable(call);
    const tagValue = config ? stringField(config, "Tag") : undefined;

    if (!config || !tagValue) {
        return undefined;
    }

    const sideValue = stringField(config, "Type")?.value;
    const side = sideValue === "Server" || sideValue === "Client" || sideValue === "Shared" ? sideValue : undefined;

    return {
        uri,
        tag: tagValue.value,
        tagSpan: { start: tagValue.contentStart, end: tagValue.contentEnd },
        side,
        variable: variableOf(parent, call),
        call,
        config,
        methods: [],
        fields: [],
        documentation: documentationBefore(chunk, parent?.kind === "Local" ? parent.start : call.start),
    };
}

function readHook(uri: string, call: CallExpression): CustomHook | undefined {
    const [nameArgument, descriptionArgument] = call.arguments;

    if (nameArgument?.kind !== "String") {
        return undefined;
    }

    return {
        uri,
        name: nameArgument.value,
        nameSpan: { start: nameArgument.contentStart, end: nameArgument.contentEnd },
        description: descriptionArgument?.kind === "String" ? descriptionArgument.value : "",
    };
}

function collectSelfFields(method: FunctionExpression, fields: ModuleField[]): void {
    walk(method.body, (node) => {
        if (node.kind !== "Assignment") {
            return;
        }

        node.targets.forEach((target, index) => {
            const value = node.values[index];

            if (target.kind === "Member" && target.indexer === "." && isName(target.object, "self") && value) {
                addField(fields, { name: target.property.name, nameSpan: target.property, value });
            }
        });
    });
}

function addField(fields: ModuleField[], field: ModuleField): void {
    if (!fields.some((existing) => existing.name === field.name)) {
        fields.push(field);
    }
}