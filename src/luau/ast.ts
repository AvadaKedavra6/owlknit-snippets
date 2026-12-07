/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import { Comment, Token } from "./lexer";

export interface Span {
    start: number;
    end: number;
}

export interface Identifier extends Span {
    kind: "Identifier";
    name: string;
}

export interface NameExpression extends Span {
    kind: "Name";
    name: string;
}

export interface MemberExpression extends Span {
    kind: "Member";
    object: Expression;
    indexer: "." | ":";
    indexerStart: number;
    property: Identifier;
}

export interface IndexExpression extends Span {
    kind: "Index";
    object: Expression;
    index: Expression;
}

export interface CallExpression extends Span {
    kind: "Call";
    callee: Expression;
    arguments: Expression[];
    argumentsStart: number;
    argumentsEnd: number | undefined;
    commas: number[];
    style: "parentheses" | "string" | "table";
}

export interface StringExpression extends Span {
    kind: "String";
    value: string;
    contentStart: number;
    contentEnd: number;
    closed: boolean;
}

export interface NumberExpression extends Span {
    kind: "Number";
    value: string;
}

export interface BooleanExpression extends Span {
    kind: "Boolean";
    value: boolean;
}

export interface NilExpression extends Span {
    kind: "Nil";
}

export interface VarargExpression extends Span {
    kind: "Vararg";
}

export interface NamedField extends Span {
    kind: "NamedField";
    key: Identifier;
    value: Expression;
}

export interface KeyedField extends Span {
    kind: "KeyedField";
    key: Expression;
    value: Expression;
}

export interface PositionalField extends Span {
    kind: "PositionalField";
    value: Expression;
}

export type TableField = NamedField | KeyedField | PositionalField;

export interface TableExpression extends Span {
    kind: "Table";
    fields: TableField[];
    closed: boolean;
}

export interface Parameter extends Span {
    kind: "Parameter";
    name: Identifier;
    type: TypeNode | undefined;
}

export interface FunctionExpression extends Span {
    kind: "Function";
    parameters: Parameter[];
    variadic: boolean;
    returnType: TypePack | undefined;
    body: Block;
    parametersEnd: number;
}

export interface BinaryExpression extends Span {
    kind: "Binary";
    operator: string;
    left: Expression;
    right: Expression;
}

export interface UnaryExpression extends Span {
    kind: "Unary";
    operator: string;
    operand: Expression;
}

export interface ParenthesizedExpression extends Span {
    kind: "Parenthesized";
    expression: Expression;
}

export interface IfExpression extends Span {
    kind: "IfExpression";
    parts: Expression[];
}

export interface CastExpression extends Span {
    kind: "Cast";
    expression: Expression;
    type: TypeNode;
}

export interface ErrorExpression extends Span {
    kind: "Error";
}

export type Expression =
    | NameExpression
    | MemberExpression
    | IndexExpression
    | CallExpression
    | StringExpression
    | NumberExpression
    | BooleanExpression
    | NilExpression
    | VarargExpression
    | TableExpression
    | FunctionExpression
    | BinaryExpression
    | UnaryExpression
    | ParenthesizedExpression
    | IfExpression
    | CastExpression
    | ErrorExpression;

export interface Binding extends Span {
    kind: "Binding";
    name: Identifier;
    type: TypeNode | undefined;
}

export interface LocalStatement extends Span {
    kind: "Local";
    bindings: Binding[];
    values: Expression[];
}

export interface LocalFunctionStatement extends Span {
    kind: "LocalFunction";
    name: Identifier;
    function: FunctionExpression;
}

export interface FunctionStatement extends Span {
    kind: "FunctionDeclaration";
    target: NameExpression | MemberExpression;
    function: FunctionExpression;
}

export interface AssignmentStatement extends Span {
    kind: "Assignment";
    targets: Expression[];
    operator: string;
    values: Expression[];
}

export interface ExpressionStatement extends Span {
    kind: "ExpressionStatement";
    expression: Expression;
}

export interface ReturnStatement extends Span {
    kind: "Return";
    values: Expression[];
}

export interface IfClause extends Span {
    kind: "IfClause";
    condition: Expression | undefined;
    body: Block;
}

export interface IfStatement extends Span {
    kind: "If";
    clauses: IfClause[];
}

export interface WhileStatement extends Span {
    kind: "While";
    condition: Expression;
    body: Block;
}

export interface RepeatStatement extends Span {
    kind: "Repeat";
    body: Block;
    condition: Expression;
}

export interface NumericForStatement extends Span {
    kind: "NumericFor";
    variable: Binding;
    range: Expression[];
    body: Block;
}

export interface GenericForStatement extends Span {
    kind: "GenericFor";
    variables: Binding[];
    iterators: Expression[];
    body: Block;
}

export interface DoStatement extends Span {
    kind: "Do";
    body: Block;
}

export interface JumpStatement extends Span {
    kind: "Break" | "Continue";
}

export interface TypeAliasStatement extends Span {
    kind: "TypeAlias";
    name: Identifier;
    generics: string[];
    type: TypeNode;
    exported: boolean;
}

export type Statement =
    | LocalStatement
    | LocalFunctionStatement
    | FunctionStatement
    | AssignmentStatement
    | ExpressionStatement
    | ReturnStatement
    | IfStatement
    | WhileStatement
    | RepeatStatement
    | NumericForStatement
    | GenericForStatement
    | DoStatement
    | JumpStatement
    | TypeAliasStatement;

export interface Block extends Span {
    kind: "Block";
    statements: Statement[];
}

export interface TypeReference extends Span {
    kind: "TypeReference";
    prefix: string | undefined;
    name: string;
    arguments: TypeNode[];
}

export interface TypeProperty extends Span {
    kind: "TypeProperty";
    name: Identifier;
    type: TypeNode;
}

export interface TypeIndexer extends Span {
    kind: "TypeIndexer";
    key: TypeNode;
    value: TypeNode;
}

export interface TypeTable extends Span {
    kind: "TypeTable";
    properties: TypeProperty[];
    indexer: TypeIndexer | undefined;
}

export interface TypeArray extends Span {
    kind: "TypeArray";
    element: TypeNode;
}

export interface TypeFunctionParameter extends Span {
    kind: "TypeFunctionParameter";
    name: string | undefined;
    type: TypeNode;
}

export interface TypeFunction extends Span {
    kind: "TypeFunction";
    generics: string[];
    parameters: TypeFunctionParameter[];
    variadic: TypeNode | undefined;
    returns: TypePack;
}

export interface TypePack extends Span {
    kind: "TypePack";
    types: TypeNode[];
    variadic: TypeNode | undefined;
}

export interface TypeUnion extends Span {
    kind: "TypeUnion";
    types: TypeNode[];
}

export interface TypeIntersection extends Span {
    kind: "TypeIntersection";
    types: TypeNode[];
}

export interface TypeOptional extends Span {
    kind: "TypeOptional";
    type: TypeNode;
}

export interface TypeSingleton extends Span {
    kind: "TypeSingleton";
    value: string | boolean;
}

export interface TypeTypeof extends Span {
    kind: "TypeTypeof";
    expression: Expression;
}

export type TypeNode =
    | TypeReference
    | TypeTable
    | TypeArray
    | TypeFunction
    | TypePack
    | TypeUnion
    | TypeIntersection
    | TypeOptional
    | TypeSingleton
    | TypeTypeof;

export type Node =
    | Expression
    | Statement
    | Block
    | Identifier
    | TableField
    | Parameter
    | Binding
    | IfClause
    | TypeNode
    | TypeProperty
    | TypeIndexer
    | TypeFunctionParameter;

export interface SyntaxError {
    message: string;
    start: number;
    end: number;
}

export interface Chunk {
    source: string;
    block: Block;
    tokens: Token[];
    comments: Comment[];
    errors: SyntaxError[];
}

export function childrenOf(node: Node): Node[] {
    switch (node.kind) {
        case "Member":
            return [node.object, node.property];
        case "Index":
            return [node.object, node.index];
        case "Call":
            return [node.callee, ...node.arguments];
        case "Table":
            return node.fields;
        case "NamedField":
            return [node.key, node.value];
        case "KeyedField":
            return [node.key, node.value];
        case "PositionalField":
            return [node.value];
        case "Function":
            return [...node.parameters, ...optionalList(node.returnType), node.body];
        case "Parameter":
            return [node.name, ...optionalList(node.type)];
        case "Binary":
            return [node.left, node.right];
        case "Unary":
            return [node.operand];
        case "Parenthesized":
            return [node.expression];
        case "IfExpression":
            return node.parts;
        case "Cast":
            return [node.expression, node.type];
        case "Binding":
            return [node.name, ...optionalList(node.type)];
        case "Local":
            return [...node.bindings, ...node.values];
        case "LocalFunction":
            return [node.name, node.function];
        case "FunctionDeclaration":
            return [node.target, node.function];
        case "Assignment":
            return [...node.targets, ...node.values];
        case "ExpressionStatement":
            return [node.expression];
        case "Return":
            return node.values;
        case "If":
            return node.clauses;
        case "IfClause":
            return [...optionalList(node.condition), node.body];
        case "While":
            return [node.condition, node.body];
        case "Repeat":
            return [node.body, node.condition];
        case "NumericFor":
            return [node.variable, ...node.range, node.body];
        case "GenericFor":
            return [...node.variables, ...node.iterators, node.body];
        case "Do":
            return [node.body];
        case "Block":
            return node.statements;
        case "TypeAlias":
            return [node.name, node.type];
        case "TypeReference":
            return node.arguments;
        case "TypeTable":
            return [...node.properties, ...optionalList(node.indexer)];
        case "TypeProperty":
            return [node.name, node.type];
        case "TypeIndexer":
            return [node.key, node.value];
        case "TypeArray":
            return [node.element];
        case "TypeFunction":
            return [...node.parameters, ...optionalList(node.variadic), node.returns];
        case "TypeFunctionParameter":
            return [node.type];
        case "TypePack":
            return [...node.types, ...optionalList(node.variadic)];
        case "TypeUnion":
        case "TypeIntersection":
            return node.types;
        case "TypeOptional":
            return [node.type];
        case "TypeTypeof":
            return [node.expression];
        default:
            return [];
    }
}

export function walk(node: Node, visitor: (node: Node, parent: Node | undefined) => boolean | void, parent?: Node): void {
    if (visitor(node, parent) === false) {
        return;
    }

    for (const child of childrenOf(node)) {
        walk(child, visitor, node);
    }
}

const expressionKinds = new Set<string>([
    "Name", "Member", "Index", "Call", "String", "Number", "Boolean", "Nil", "Vararg",
    "Table", "Function", "Binary", "Unary", "Parenthesized", "IfExpression", "Cast", "Error",
]);

export function isExpression(node: Node): node is Expression {
    return expressionKinds.has(node.kind);
}

function optionalList<T>(value: T | undefined): T[] {
    return value === undefined ? [] : [value];
}