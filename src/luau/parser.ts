/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import {
    Binding,
    Block,
    CallExpression,
    Chunk,
    Expression,
    FunctionExpression,
    Identifier,
    IfClause,
    MemberExpression,
    NameExpression,
    Parameter,
    Statement,
    SyntaxError,
    TableExpression,
    TableField,
    TypeFunctionParameter,
    TypeNode,
    TypePack,
    TypeProperty,
    TypeIndexer,
} from "./ast";
import { Token, tokenize } from "./lexer";

export function parse(source: string): Chunk {
    const { tokens, comments } = tokenize(source);
    const parser = new Parser(source, tokens);
    const block = parser.parseChunk();

    return { source, block, tokens, comments, errors: parser.errors };
}

const blockEnders = new Set(["end", "else", "elseif", "until"]);

const statementKeywords = new Set(["local", "function", "return", "if", "while", "for", "repeat", "do", "break"]);

const binaryPriority: Record<string, [number, number]> = {
    "or": [1, 1],
    "and": [2, 2],
    "<": [3, 3],
    ">": [3, 3],
    "<=": [3, 3],
    ">=": [3, 3],
    "~=": [3, 3],
    "==": [3, 3],
    "..": [5, 4],
    "+": [6, 6],
    "-": [6, 6],
    "*": [7, 7],
    "/": [7, 7],
    "//": [7, 7],
    "%": [7, 7],
    "^": [10, 9],
};

const unaryPriority = 8;

const compoundOperators = new Set(["=", "+=", "-=", "*=", "/=", "//=", "%=", "^=", "..="]);

class Parser {
    readonly errors: SyntaxError[] = [];
    private index = 0;

    constructor(private readonly source: string, private readonly tokens: Token[]) {}

    parseChunk(): Block {
        const block = this.parseBlock();

        while (!this.isAtEnd()) {
            this.error(`Unexpected '${this.current.value}'`);
            this.advance();
            block.statements.push(...this.parseBlock().statements);
        }

        block.start = 0;
        block.end = this.source.length;

        return block;
    }

    private get current(): Token {
        return this.tokens[this.index];
    }

    private get previous(): Token {
        return this.tokens[Math.max(0, this.index - 1)];
    }

    private peek(distance = 1): Token {
        return this.tokens[Math.min(this.index + distance, this.tokens.length - 1)];
    }

    private isAtEnd(): boolean {
        return this.current.kind === "eof";
    }

    private advance(): Token {
        const token = this.current;

        if (!this.isAtEnd()) {
            this.index++;
        }

        return token;
    }

    private check(value: string): boolean {
        const token = this.current;
        return (token.kind === "symbol" || token.kind === "keyword") && token.value === value;
    }

    private checkName(value?: string): boolean {
        return this.current.kind === "name" && (value === undefined || this.current.value === value);
    }

    private accept(value: string): Token | undefined {
        return this.check(value) ? this.advance() : undefined;
    }

    private expect(value: string): Token | undefined {
        const token = this.accept(value);

        if (!token) {
            this.error(`Expected '${value}'`);
        }

        return token;
    }

    private error(message: string): void {
        this.errors.push({ message, start: this.current.start, end: this.current.end });
    }

    private parseBlock(): Block {
        const start = this.current.start;
        const statements: Statement[] = [];

        while (!this.isAtEnd() && !(this.current.kind === "keyword" && blockEnders.has(this.current.value))) {
            const before = this.index;

            if (this.accept(";")) {
                continue;
            }

            const statement = this.parseStatement();

            if (statement) {
                statements.push(statement);
            }

            if (this.index === before) {
                this.error(`Unexpected '${this.current.value}'`);
                this.advance();
            }
        }

        return { kind: "Block", statements, start, end: this.previous.end };
    }

    private parseStatement(): Statement | undefined {
        const token = this.current;

        if (token.kind === "keyword") {
            switch (token.value) {
                case "local":
                    return this.parseLocal();
                case "function":
                    return this.parseFunctionStatement();
                case "return":
                    return this.parseReturn();
                case "if":
                    return this.parseIf();
                case "while":
                    return this.parseWhile();
                case "repeat":
                    return this.parseRepeat();
                case "for":
                    return this.parseFor();
                case "do":
                    return this.parseDo();
                case "break":
                    this.advance();
                    return { kind: "Break", start: token.start, end: token.end };
            }
        }

        if (this.checkName("continue") && this.endsStatement(this.peek(), this.current)) {
            this.advance();
            return { kind: "Continue", start: token.start, end: token.end };
        }

        if (this.checkName("type") && this.peek().kind === "name") {
            return this.parseTypeAlias(false);
        }

        if (this.checkName("export") && this.peek().kind === "name" && this.peek().value === "type") {
            this.advance();
            return this.parseTypeAlias(true, token.start);
        }

        return this.parseExpressionStatement();
    }

    private endsStatement(token: Token, after: Token): boolean {
        if (token.kind === "eof") {
            return true;
        }

        if (token.kind === "keyword") {
            return blockEnders.has(token.value) || statementKeywords.has(token.value);
        }

        if (token.kind === "symbol" && token.value === ";") {
            return true;
        }

        return this.source.slice(after.end, token.start).includes("\n");
    }

    private parseLocal(): Statement {
        const start = this.advance().start;

        if (this.accept("function")) {
            const name = this.parseIdentifier();
            const body = this.parseFunctionBody(this.current.start);

            return { kind: "LocalFunction", name, function: body, start, end: body.end };
        }

        const bindings: Binding[] = [];

        do {
            bindings.push(this.parseBinding());
        } while (this.accept(","));

        const values = this.accept("=") ? this.parseExpressionList() : [];
        const end = values.length > 0 ? values[values.length - 1].end : bindings[bindings.length - 1].end;

        return { kind: "Local", bindings, values, start, end };
    }

    private parseBinding(): Binding {
        const name = this.parseIdentifier();
        const type = this.accept(":") ? this.parseType() : undefined;

        return { kind: "Binding", name, type, start: name.start, end: type?.end ?? name.end };
    }

    private parseIdentifier(): Identifier {
        const token = this.current;

        if (token.kind === "name") {
            this.advance();
            return { kind: "Identifier", name: token.value, start: token.start, end: token.end };
        }

        this.error("Expected a name");

        return { kind: "Identifier", name: "", start: this.previous.end, end: this.previous.end };
    }

    private parseFunctionStatement(): Statement {
        const start = this.advance().start;
        const first = this.parseIdentifier();

        let target: NameExpression | MemberExpression = { kind: "Name", name: first.name, start: first.start, end: first.end };

        while (this.check(".") || this.check(":")) {
            const indexer = this.advance();
            const property = this.parseIdentifier();

            target = {
                kind: "Member",
                object: target,
                indexer: indexer.value as "." | ":",
                indexerStart: indexer.start,
                property,
                start: target.start,
                end: property.end,
            };

            if (indexer.value === ":") {
                break;
            }
        }

        const body = this.parseFunctionBody(this.current.start);

        return { kind: "FunctionDeclaration", target, function: body, start, end: body.end };
    }

    private parseFunctionBody(start: number): FunctionExpression {
        if (this.check("<")) {
            this.parseGenericNames();
        }

        const parameters: Parameter[] = [];
        let variadic = false;

        if (this.expect("(")) {
            while (!this.check(")") && !this.isAtEnd()) {
                if (this.accept("...")) {
                    variadic = true;

                    if (this.accept(":")) {
                        this.parseType();
                    }

                    break;
                }

                if (this.current.kind !== "name") {
                    break;
                }

                const name = this.parseIdentifier();
                const type = this.accept(":") ? this.parseType() : undefined;

                parameters.push({ kind: "Parameter", name, type, start: name.start, end: type?.end ?? name.end });

                if (!this.accept(",")) {
                    break;
                }
            }

            this.expect(")");
        }

        const parametersEnd = this.previous.end;
        const returnType = this.accept(":") ? this.parseReturnType() : undefined;
        const body = this.parseBlock();
        const endToken = this.expect("end");

        return {
            kind: "Function",
            parameters,
            variadic,
            returnType,
            body,
            parametersEnd,
            start,
            end: endToken?.end ?? this.previous.end,
        };
    }

    private parseReturn(): Statement {
        const start = this.advance().start;
        const isEmpty = this.isAtEnd() || this.check(";") || (this.current.kind === "keyword" && blockEnders.has(this.current.value));
        const values = isEmpty ? [] : this.parseExpressionList();

        return { kind: "Return", values, start, end: this.previous.end };
    }

    private parseIf(): Statement {
        const start = this.current.start;
        const clauses: IfClause[] = [];

        while (this.check("if") || this.check("elseif")) {
            const clauseStart = this.advance().start;
            const condition = this.parseExpression();

            this.expect("then");

            const body = this.parseBlock();
            clauses.push({ kind: "IfClause", condition, body, start: clauseStart, end: body.end });
        }

        if (this.check("else")) {
            const clauseStart = this.advance().start;
            const body = this.parseBlock();

            clauses.push({ kind: "IfClause", condition: undefined, body, start: clauseStart, end: body.end });
        }

        this.expect("end");

        return { kind: "If", clauses, start, end: this.previous.end };
    }

    private parseWhile(): Statement {
        const start = this.advance().start;
        const condition = this.parseExpression();

        this.expect("do");

        const body = this.parseBlock();
        this.expect("end");

        return { kind: "While", condition, body, start, end: this.previous.end };
    }

    private parseRepeat(): Statement {
        const start = this.advance().start;
        const body = this.parseBlock();

        this.expect("until");

        const condition = this.parseExpression();

        return { kind: "Repeat", body, condition, start, end: condition.end };
    }

    private parseFor(): Statement {
        const start = this.advance().start;
        const first = this.parseBinding();

        if (this.accept("=")) {
            const range = this.parseExpressionList();

            this.expect("do");

            const body = this.parseBlock();
            this.expect("end");

            return { kind: "NumericFor", variable: first, range, body, start, end: this.previous.end };
        }

        const variables = [first];

        while (this.accept(",")) {
            variables.push(this.parseBinding());
        }

        this.expect("in");

        const iterators = this.parseExpressionList();

        this.expect("do");

        const body = this.parseBlock();
        this.expect("end");

        return { kind: "GenericFor", variables, iterators, body, start, end: this.previous.end };
    }

    private parseDo(): Statement {
        const start = this.advance().start;
        const body = this.parseBlock();

        this.expect("end");

        return { kind: "Do", body, start, end: this.previous.end };
    }

    private parseTypeAlias(exported: boolean, start = this.current.start): Statement {
        this.advance();

        const name = this.parseIdentifier();
        const generics = this.check("<") ? this.parseGenericNames() : [];

        this.expect("=");

        const type = this.parseType();

        return { kind: "TypeAlias", name, generics, type, exported, start, end: type.end };
    }

    private parseExpressionStatement(): Statement {
        const start = this.current.start;
        const expression = this.parseSuffixedExpression();

        if (this.check(",") || (this.current.kind === "symbol" && compoundOperators.has(this.current.value))) {
            const targets = [expression];

            while (this.accept(",")) {
                targets.push(this.parseSuffixedExpression());
            }

            const operator = this.current.kind === "symbol" && compoundOperators.has(this.current.value) ? this.advance().value : "=";

            if (operator === "=" && this.previous.value !== "=") {
                this.error("Expected '='");
            }

            const values = this.parseExpressionList();

            return { kind: "Assignment", targets, operator, values, start, end: this.previous.end };
        }

        return { kind: "ExpressionStatement", expression, start, end: expression.end };
    }

    private parseExpressionList(): Expression[] {
        const expressions = [this.parseExpression()];

        while (this.accept(",")) {
            expressions.push(this.parseExpression());
        }

        return expressions;
    }

    private parseExpression(limit = 0): Expression {
        let left: Expression;
        const start = this.current.start;

        if (this.check("not") || this.check("-") || this.check("#")) {
            const operator = this.advance().value;
            const operand = this.parseExpression(unaryPriority);

            left = { kind: "Unary", operator, operand, start, end: operand.end };
        } else {
            left = this.parseSimpleExpression();
        }

        while (true) {
            const operator = this.current.value;
            const priority = (this.current.kind === "symbol" || this.current.kind === "keyword") ? binaryPriority[operator] : undefined;

            if (!priority || priority[0] <= limit) {
                break;
            }

            this.advance();

            const right = this.parseExpression(priority[1]);
            left = { kind: "Binary", operator, left, right, start: left.start, end: right.end };
        }

        return left;
    }

    private parseSimpleExpression(): Expression {
        const token = this.current;
        let expression: Expression;

        if (token.kind === "number") {
            this.advance();
            expression = { kind: "Number", value: token.value, start: token.start, end: token.end };
        } else if (token.kind === "string") {
            this.advance();
            expression = {
                kind: "String",
                value: token.value,
                contentStart: token.contentStart,
                contentEnd: token.contentEnd,
                closed: token.closed,
                start: token.start,
                end: token.end,
            };
        } else if (this.check("nil")) {
            this.advance();
            expression = { kind: "Nil", start: token.start, end: token.end };
        } else if (this.check("true") || this.check("false")) {
            this.advance();
            expression = { kind: "Boolean", value: token.value === "true", start: token.start, end: token.end };
        } else if (this.check("...")) {
            this.advance();
            expression = { kind: "Vararg", start: token.start, end: token.end };
        } else if (this.check("{")) {
            expression = this.parseTable();
        } else if (this.check("function")) {
            this.advance();
            expression = this.parseFunctionBody(token.start);
        } else if (this.check("if")) {
            expression = this.parseIfExpression();
        } else {
            expression = this.parseSuffixedExpression();
        }

        while (this.check("::")) {
            this.advance();

            const type = this.parseType();
            expression = { kind: "Cast", expression, type, start: expression.start, end: type.end };
        }

        return expression;
    }

    private parseIfExpression(): Expression {
        const start = this.advance().start;
        const parts = [this.parseExpression()];

        this.expect("then");
        parts.push(this.parseExpression());

        while (this.accept("elseif")) {
            parts.push(this.parseExpression());
            this.expect("then");
            parts.push(this.parseExpression());
        }

        if (this.expect("else")) {
            parts.push(this.parseExpression());
        }

        return { kind: "IfExpression", parts, start, end: this.previous.end };
    }

    private parsePrimaryExpression(): Expression {
        const token = this.current;

        if (token.kind === "name") {
            this.advance();
            return { kind: "Name", name: token.value, start: token.start, end: token.end };
        }

        if (this.check("(")) {
            this.advance();

            const expression = this.parseExpression();
            this.expect(")");

            return { kind: "Parenthesized", expression, start: token.start, end: this.previous.end };
        }

        this.error("Expected an expression");

        return { kind: "Error", start: token.start, end: token.start };
    }

    private parseSuffixedExpression(): Expression {
        let expression = this.parsePrimaryExpression();

        while (true) {
            if (this.check(".") || this.check(":")) {
                const indexer = this.advance();
                const property = this.parseIdentifier();

                expression = {
                    kind: "Member",
                    object: expression,
                    indexer: indexer.value as "." | ":",
                    indexerStart: indexer.start,
                    property,
                    start: expression.start,
                    end: property.name === "" ? indexer.end : property.end,
                };

                if (indexer.value === ":" && property.name !== "") {
                    expression = this.parseCallArguments(expression);
                }
            } else if (this.check("[")) {
                this.advance();

                const index = this.parseExpression();
                this.expect("]");

                expression = { kind: "Index", object: expression, index, start: expression.start, end: this.previous.end };
            } else if (this.check("(") || this.check("{") || this.current.kind === "string") {
                expression = this.parseCallArguments(expression);
            } else {
                return expression;
            }
        }
    }

    private parseCallArguments(callee: Expression): CallExpression {
        const token = this.current;

        if (token.kind === "string" || this.check("{")) {
            const argument = this.parseSimpleExpression();

            return {
                kind: "Call",
                callee,
                arguments: [argument],
                argumentsStart: argument.start,
                argumentsEnd: argument.end,
                commas: [],
                style: token.kind === "string" ? "string" : "table",
                start: callee.start,
                end: argument.end,
            };
        }

        if (!this.check("(")) {
            this.error("Expected arguments");

            return {
                kind: "Call",
                callee,
                arguments: [],
                argumentsStart: callee.end,
                argumentsEnd: callee.end,
                commas: [],
                style: "parentheses",
                start: callee.start,
                end: callee.end,
            };
        }

        const open = this.advance();
        const args: Expression[] = [];
        const commas: number[] = [];

        if (!this.check(")")) {
            while (!this.isAtEnd()) {
                if (this.current.kind === "keyword" && (blockEnders.has(this.current.value) || this.current.value === "local")) {
                    break;
                }

                const argument = this.parseExpression();
                args.push(argument);

                const comma = this.accept(",");

                if (!comma) {
                    break;
                }

                commas.push(comma.start);
            }
        }

        const close = this.expect(")");

        return {
            kind: "Call",
            callee,
            arguments: args,
            argumentsStart: open.start,
            argumentsEnd: close?.start,
            commas,
            style: "parentheses",
            start: callee.start,
            end: close?.end ?? this.previous.end,
        };
    }

    private parseTable(): TableExpression {
        const start = this.advance().start;
        const fields: TableField[] = [];

        while (!this.check("}") && !this.isAtEnd()) {
            if (this.current.kind === "keyword" && (blockEnders.has(this.current.value) || this.current.value === "local")) {
                break;
            }

            const before = this.index;
            fields.push(this.parseTableField());

            if (this.index === before) {
                break;
            }

            if (!this.accept(",") && !this.accept(";")) {
                break;
            }
        }

        const close = this.expect("}");

        return { kind: "Table", fields, closed: close !== undefined, start, end: close?.end ?? this.previous.end };
    }

    private parseTableField(): TableField {
        const start = this.current.start;

        if (this.check("[")) {
            this.advance();

            const key = this.parseExpression();
            this.expect("]");
            this.expect("=");

            const value = this.parseExpression();

            return { kind: "KeyedField", key, value, start, end: value.end };
        }

        if (this.current.kind === "name" && this.peek().kind === "symbol" && this.peek().value === "=") {
            const key = this.parseIdentifier();
            this.advance();

            const value = this.parseExpression();

            return { kind: "NamedField", key, value, start, end: value.end };
        }

        const value = this.parseExpression();

        return { kind: "PositionalField", value, start, end: value.end };
    }

    private parseGenericNames(): string[] {
        const names: string[] = [];

        this.expect("<");

        while (this.current.kind === "name") {
            names.push(this.advance().value);
            this.accept("...");

            if (this.accept("=")) {
                this.parseType();
            }

            if (!this.accept(",")) {
                break;
            }
        }

        this.expect(">");

        return names;
    }

    private parseType(): TypeNode {
        const start = this.current.start;
        this.accept("|");

        const first = this.parseIntersectionType();

        if (!this.check("|")) {
            return first;
        }

        const types = [first];

        while (this.accept("|")) {
            types.push(this.parseIntersectionType());
        }

        return { kind: "TypeUnion", types, start, end: this.previous.end };
    }

    private parseIntersectionType(): TypeNode {
        const start = this.current.start;
        this.accept("&");

        const first = this.parseOptionalType();

        if (!this.check("&")) {
            return first;
        }

        const types = [first];

        while (this.accept("&")) {
            types.push(this.parseOptionalType());
        }

        return { kind: "TypeIntersection", types, start, end: this.previous.end };
    }

    private parseOptionalType(): TypeNode {
        let type = this.parseSimpleType();

        while (this.check("?")) {
            const mark = this.advance();
            type = { kind: "TypeOptional", type, start: type.start, end: mark.end };
        }

        return type;
    }

    private parseSimpleType(): TypeNode {
        const token = this.current;

        if (token.kind === "string") {
            this.advance();
            return { kind: "TypeSingleton", value: token.value, start: token.start, end: token.end };
        }

        if (this.check("true") || this.check("false")) {
            this.advance();
            return { kind: "TypeSingleton", value: token.value === "true", start: token.start, end: token.end };
        }

        if (this.check("nil")) {
            this.advance();
            return { kind: "TypeReference", prefix: undefined, name: "nil", arguments: [], start: token.start, end: token.end };
        }

        if (this.check("{")) {
            return this.parseTableType();
        }

        if (this.check("(") || this.check("<")) {
            return this.parseFunctionOrPackType();
        }

        if (this.check("...")) {
            this.advance();

            const variadic = this.parseType();

            return { kind: "TypePack", types: [], variadic, start: token.start, end: variadic.end };
        }

        if (this.checkName("typeof") && this.peek().value === "(") {
            this.advance();
            this.advance();

            const expression = this.parseExpression();
            this.expect(")");

            return { kind: "TypeTypeof", expression, start: token.start, end: this.previous.end };
        }

        if (token.kind === "name") {
            return this.parseTypeReference();
        }

        this.error("Expected a type");

        return { kind: "TypeReference", prefix: undefined, name: "any", arguments: [], start: token.start, end: token.start };
    }

    private parseTypeReference(): TypeNode {
        const start = this.current.start;
        let prefix: string | undefined;
        let name = this.advance().value;

        if (this.check(".") && this.peek().kind === "name") {
            this.advance();
            prefix = name;
            name = this.advance().value;
        }

        const args: TypeNode[] = [];

        if (this.check("<")) {
            this.advance();

            while (!this.check(">") && !this.isAtEnd()) {
                args.push(this.parseType());

                if (!this.accept(",")) {
                    break;
                }
            }

            this.expect(">");
        }

        return { kind: "TypeReference", prefix, name, arguments: args, start, end: this.previous.end };
    }

    private parseTableType(): TypeNode {
        const start = this.advance().start;
        const properties: TypeProperty[] = [];
        let indexer: TypeIndexer | undefined;

        const isProperty = () =>
            (this.current.kind === "name" || this.current.kind === "keyword") && this.peek().value === ":";

        if (!this.check("}") && !this.check("[") && !isProperty()) {
            const element = this.parseType();
            this.expect("}");

            return { kind: "TypeArray", element, start, end: this.previous.end };
        }

        while (!this.check("}") && !this.isAtEnd()) {
            if ((this.checkName("read") || this.checkName("write")) && this.peek().kind === "name") {
                this.advance();
            }

            if (this.check("[")) {
                const indexerStart = this.advance().start;

                if (this.current.kind === "string" && this.peek().value === "]") {
                    const keyToken = this.advance();
                    this.advance();
                    this.expect(":");

                    const type = this.parseType();
                    const name: Identifier = { kind: "Identifier", name: keyToken.value, start: keyToken.start, end: keyToken.end };

                    properties.push({ kind: "TypeProperty", name, type, start: indexerStart, end: type.end });
                } else {
                    const key = this.parseType();
                    this.expect("]");
                    this.expect(":");

                    const value = this.parseType();
                    indexer = { kind: "TypeIndexer", key, value, start: indexerStart, end: value.end };
                }
            } else if (isProperty()) {
                const nameToken = this.advance();
                this.advance();

                const type = this.parseType();
                const name: Identifier = { kind: "Identifier", name: nameToken.value, start: nameToken.start, end: nameToken.end };

                properties.push({ kind: "TypeProperty", name, type, start: nameToken.start, end: type.end });
            } else {
                this.error("Expected a table type field");
                break;
            }

            if (!this.accept(",") && !this.accept(";")) {
                break;
            }
        }

        this.expect("}");

        return { kind: "TypeTable", properties, indexer, start, end: this.previous.end };
    }

    private parseFunctionOrPackType(): TypeNode {
        const start = this.current.start;
        const generics = this.check("<") ? this.parseGenericNames() : [];
        const parameters: TypeFunctionParameter[] = [];
        let variadic: TypeNode | undefined;

        this.expect("(");

        while (!this.check(")") && !this.isAtEnd()) {
            const parameterStart = this.current.start;

            if (this.accept("...")) {
                variadic = this.parseType();
            } else {
                let name: string | undefined;

                if (this.current.kind === "name" && this.peek().value === ":") {
                    name = this.advance().value;
                    this.advance();
                }

                const type = this.parseType();
                parameters.push({ kind: "TypeFunctionParameter", name, type, start: parameterStart, end: type.end });
            }

            if (!this.accept(",")) {
                break;
            }
        }

        this.expect(")");

        if (this.accept("->")) {
            const returns = this.parseReturnType();
            return { kind: "TypeFunction", generics, parameters, variadic, returns, start, end: returns.end };
        }

        if (parameters.length === 1 && !variadic && parameters[0].name === undefined) {
            return parameters[0].type;
        }

        return { kind: "TypePack", types: parameters.map((parameter) => parameter.type), variadic, start, end: this.previous.end };
    }

    private parseReturnType(): TypePack {
        const type = this.parseType();

        if (type.kind === "TypePack") {
            return type;
        }

        return { kind: "TypePack", types: [type], variadic: undefined, start: type.start, end: type.end };
    }
}