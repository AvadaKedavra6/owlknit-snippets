/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import { Span } from "../luau/ast";

export type Side = "server" | "client";

export interface Documentation {
    summary: string;
    parameters: Map<string, string>;
    side: Side | undefined;
    docs: string | undefined;
    deprecated: boolean;
    intrinsic: string | undefined;
    fires: string | undefined;
}

export interface SourceLocation {
    uri: string;
    span: Span;
}

export interface Property {
    name: string;
    type: LuauType;
    documentation: Documentation;
    location: SourceLocation | undefined;
}

export interface FunctionParameter {
    name: string | undefined;
    type: LuauType;
}

export interface PrimitiveType {
    kind: "primitive";
    name: string;
}

export interface NamedType {
    kind: "named";
    prefix: string | undefined;
    name: string;
    arguments: LuauType[];
}

export interface LiteralType {
    kind: "literal";
    value: string | boolean;
}

export interface TableType {
    kind: "table";
    name: string | undefined;
    properties: Map<string, Property>;
    indexer: { key: LuauType; value: LuauType } | undefined;
}

export interface ArrayType {
    kind: "array";
    element: LuauType;
}

export interface FunctionType {
    kind: "function";
    parameters: FunctionParameter[];
    variadic: LuauType | undefined;
    returns: LuauType[];
    returnsVariadic: LuauType | undefined;
}

export interface UnionType {
    kind: "union";
    types: LuauType[];
}

export interface IntersectionType {
    kind: "intersection";
    types: LuauType[];
}

export interface OptionalType {
    kind: "optional";
    type: LuauType;
}

export type LuauType =
    | PrimitiveType
    | NamedType
    | LiteralType
    | TableType
    | ArrayType
    | FunctionType
    | UnionType
    | IntersectionType
    | OptionalType;

export const primitiveNames = new Set([
    "any", "unknown", "never", "nil", "string", "number", "boolean",
    "thread", "buffer", "userdata", "vector", "table", "function",
]);

export const unknownType: PrimitiveType = { kind: "primitive", name: "unknown" };
export const anyType: PrimitiveType = { kind: "primitive", name: "any" };
export const stringType: PrimitiveType = { kind: "primitive", name: "string" };
export const numberType: PrimitiveType = { kind: "primitive", name: "number" };
export const booleanType: PrimitiveType = { kind: "primitive", name: "boolean" };
export const nilType: PrimitiveType = { kind: "primitive", name: "nil" };

export function primitive(name: string): PrimitiveType {
    return { kind: "primitive", name };
}

export function literal(value: string | boolean): LiteralType {
    return { kind: "literal", value };
}

export function named(name: string, prefix?: string): NamedType {
    return { kind: "named", prefix, name, arguments: [] };
}

export function emptyDocumentation(summary = ""): Documentation {
    return {
        summary,
        parameters: new Map(),
        side: undefined,
        docs: undefined,
        deprecated: false,
        intrinsic: undefined,
        fires: undefined,
    };
}

export function createTable(name?: string): TableType {
    return { kind: "table", name, properties: new Map(), indexer: undefined };
}

export function addProperty(table: TableType, name: string, type: LuauType, documentation = emptyDocumentation(), location?: SourceLocation): Property {
    const property = { name, type, documentation, location };
    table.properties.set(name, property);

    return property;
}

export function addLazyProperty(table: TableType, name: string, resolveType: () => LuauType, documentation = emptyDocumentation(), location?: SourceLocation): void {
    let resolved: LuauType | undefined;
    let resolving = false;

    const property: Property = {
        name,
        documentation,
        location,

        get type(): LuauType {
            if (resolved) {
                return resolved;
            }

            if (resolving) {
                return unknownType;
            }

            resolving = true;
            resolved = resolveType();
            resolving = false;

            return resolved;
        },
    };

    table.properties.set(name, property);
}

export function isUnknown(type: LuauType): boolean {
    return type.kind === "primitive" && (type.name === "unknown" || type.name === "any");
}

export function isMethod(type: LuauType): type is FunctionType {
    return type.kind === "function" && type.parameters[0]?.name === "self";
}

export function visibleParameters(type: FunctionType, calledAsMethod: boolean): FunctionParameter[] {
    return calledAsMethod && isMethod(type) ? type.parameters.slice(1) : type.parameters;
}

export function isRequired(type: LuauType): boolean {
    switch (type.kind) {
        case "optional":
            return false;

        case "primitive":
            return !["nil", "any", "unknown"].includes(type.name);

        case "union":
            return type.types.every(isRequired);

        default:
            return true;
    }
}