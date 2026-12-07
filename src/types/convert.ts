/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import { Chunk, TypeNode, TypePack } from "../luau/ast";
import { documentationBefore } from "./documentation";
import { LuauType, SourceLocation, TableType, primitive, primitiveNames, unknownType } from "./types";

export interface ConvertOptions {
    chunk: Chunk;
    uri?: string;
}

export function convertType(node: TypeNode, options: ConvertOptions): LuauType {
    switch (node.kind) {
        case "TypeReference": {
            if (node.prefix === undefined && primitiveNames.has(node.name) && node.arguments.length === 0) {
                return primitive(node.name);
            }

            return {
                kind: "named",
                prefix: node.prefix,
                name: node.name,
                arguments: node.arguments.map((argument) => convertType(argument, options)),
            };
        }

        case "TypeSingleton":
            return { kind: "literal", value: node.value };

        case "TypeArray":
            return { kind: "array", element: convertType(node.element, options) };

        case "TypeTable": {
            const table: TableType = { kind: "table", name: undefined, properties: new Map(), indexer: undefined };

            for (const property of node.properties) {
                const location: SourceLocation | undefined = options.uri ? { uri: options.uri, span: property.name } : undefined;

                table.properties.set(property.name.name, {
                    name: property.name.name,
                    type: convertType(property.type, options),
                    documentation: documentationBefore(options.chunk, property.start),
                    location,
                });
            }

            if (node.indexer) {
                table.indexer = {
                    key: convertType(node.indexer.key, options),
                    value: convertType(node.indexer.value, options),
                };
            }

            return table;
        }

        case "TypeFunction": {
            const returns = convertPack(node.returns, options);

            return {
                kind: "function",
                parameters: node.parameters.map((parameter) => ({
                    name: parameter.name,
                    type: convertType(parameter.type, options),
                })),
                variadic: node.variadic ? convertType(node.variadic, options) : undefined,
                returns: returns.types,
                returnsVariadic: returns.variadic,
            };
        }

        case "TypePack": {
            const pack = convertPack(node, options);
            return pack.types[0] ?? pack.variadic ?? primitive("nil");
        }

        case "TypeUnion":
            return { kind: "union", types: node.types.map((type) => convertType(type, options)) };

        case "TypeIntersection":
            return { kind: "intersection", types: node.types.map((type) => convertType(type, options)) };

        case "TypeOptional":
            return { kind: "optional", type: convertType(node.type, options) };

        case "TypeTypeof":
            return unknownType;
    }
}

export function convertPack(pack: TypePack, options: ConvertOptions): { types: LuauType[]; variadic: LuauType | undefined } {
    return {
        types: pack.types.map((type) => convertType(type, options)),
        variadic: pack.variadic ? convertType(pack.variadic, options) : undefined,
    };
}