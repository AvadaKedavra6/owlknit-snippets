/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { tokenize } from "../luau/lexer";
import { parse } from "../luau/parser";
import { formatFunctionSignature, formatTableDefinition } from "../types/format";
import { TypeRegistry } from "../types/registry";
import { definitionsPath } from "./helpers";

describe("lexer", () => {
    it("reads strings, long strings and comments", () => {
        const { tokens, comments } = tokenize(`local a = "x" .. [[long]] --- doc\n-- note`);

        assert.deepEqual(tokens.filter((token) => token.kind === "string").map((token) => token.value), ["x", "long"]);
        assert.equal(comments.length, 2);
        assert.equal(comments[0].isDocumentation, true);
        assert.equal(comments[1].isDocumentation, false);
    });

    it("keeps unclosed strings open", () => {
        const { tokens } = tokenize(`Owl.GetService("Coin`);
        const literal = tokens.find((token) => token.kind === "string");

        assert.equal(literal?.closed, false);
        assert.equal(literal?.value, "Coin");
    });
});

describe("parser", () => {
    it("parses Luau syntax without errors", () => {
        const chunk = parse(`
            type Pair<T> = { first: T, second: T? }
            local value: number = if ready then 1 else 2
            value += 1
            local function add(a: number, ...: number): number
                return a
            end
            for index = 1, 10 do
                if index > 5 then continue end
            end
            local cast = (value :: any) :: number
        `);

        assert.deepEqual(chunk.errors, []);
    });

    it("recovers from code being typed", () => {
        const chunk = parse(`Owl.\nlocal x = CoinService:GetCoins(\nreturn x`);
        const kinds = chunk.block.statements.map((statement) => statement.kind);

        assert.deepEqual(kinds, ["ExpressionStatement", "Local", "Return"]);
    });

    it("reads the OwlKnit definitions file", () => {
        const chunk = parse(readFileSync(definitionsPath, "utf8"));

        assert.deepEqual(chunk.errors, []);
        assert.ok(chunk.block.statements.length > 50);
    });
});

describe("types", () => {
    const registry = TypeRegistry.fromDefinitions(readFileSync(definitionsPath, "utf8"));

    it("formats signatures like Luau", () => {
        const owl = registry.alias("Owl");
        const createService = owl && registry.property(owl.type, "CreateService");

        assert.ok(createService && createService.type.kind === "function");
        assert.equal(formatFunctionSignature("Owl.CreateService", createService.type, false), "function Owl.CreateService(config: ServiceConfig): Service");
        assert.equal(createService.documentation.intrinsic, "CreateService");
        assert.equal(createService.documentation.side, "server");
    });

    it("expands option tables", () => {
        const config = registry.alias("ComponentConfig");
        const table = config && registry.tables(config.type)[0];

        assert.ok(table);
        assert.match(formatTableDefinition("ComponentConfig", table), /Type: "Server" \| "Client" \| "Shared",/);
    });
});