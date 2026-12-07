/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

export type TokenKind = "name" | "keyword" | "number" | "string" | "symbol" | "eof";

export interface Token {
    kind: TokenKind;
    value: string;
    start: number;
    end: number;
    contentStart: number;
    contentEnd: number;
    closed: boolean;
}

export interface Comment {
    text: string;
    start: number;
    end: number;
    isDocumentation: boolean;
}

export interface LexResult {
    tokens: Token[];
    comments: Comment[];
}

const keywords = new Set([
    "and", "break", "do", "else", "elseif", "end", "false", "for", "function", "if",
    "in", "local", "nil", "not", "or", "repeat", "return", "then", "true", "until", "while",
]);

const symbols = [
    "...", "..=", "//=",
    "==", "~=", "<=", ">=", "->", "::", "..", "+=", "-=", "*=", "/=", "%=", "^=", "//",
    "+", "-", "*", "/", "%", "^", "#", "<", ">", "=", "(", ")", "{", "}", "[", "]",
    ";", ":", ",", ".", "?", "&", "|", "@",
];

export function tokenize(source: string): LexResult {
    const lexer = new Lexer(source);
    return lexer.run();
}

class Lexer {
    private position = 0;
    private readonly tokens: Token[] = [];
    private readonly comments: Comment[] = [];

    constructor(private readonly source: string) {}

    run(): LexResult {
        while (this.position < this.source.length) {
            this.skipWhitespace();

            if (this.position >= this.source.length) {
                break;
            }

            this.readNext();
        }

        this.push("eof", "", this.source.length, this.source.length);

        return { tokens: this.tokens, comments: this.comments };
    }

    private readNext(): void {
        const char = this.source[this.position];
        const next = this.source[this.position + 1] ?? "";

        if (char === "-" && next === "-") {
            this.readComment();
        } else if (isNameStart(char)) {
            this.readName();
        } else if (isDigit(char) || (char === "." && isDigit(next))) {
            this.readNumber();
        } else if (char === "\"" || char === "'" || char === "`") {
            this.readQuotedString(char);
        } else if (char === "[" && this.longBracketLevel(this.position) >= 0) {
            this.readLongString();
        } else {
            this.readSymbol();
        }
    }

    private skipWhitespace(): void {
        while (this.position < this.source.length && /\s/.test(this.source[this.position])) {
            this.position++;
        }
    }

    private readComment(): void {
        const start = this.position;
        this.position += 2;

        const level = this.source[this.position] === "[" ? this.longBracketLevel(this.position) : -1;

        if (level >= 0) {
            this.position = this.findLongBracketEnd(this.position + level + 2, level).end;
        } else {
            const lineEnd = this.source.indexOf("\n", this.position);
            this.position = lineEnd === -1 ? this.source.length : lineEnd;
        }

        const text = this.source.slice(start, this.position);
        const isDocumentation = level < 0 && text.startsWith("---") && !text.startsWith("----");

        this.comments.push({ text, start, end: this.position, isDocumentation });
    }

    private readName(): void {
        const start = this.position;

        while (this.position < this.source.length && isNamePart(this.source[this.position])) {
            this.position++;
        }

        const value = this.source.slice(start, this.position);
        this.push(keywords.has(value) ? "keyword" : "name", value, start, this.position);
    }

    private readNumber(): void {
        const start = this.position;
        const prefix = this.source.slice(start, start + 2).toLowerCase();

        if (prefix === "0x" || prefix === "0b") {
            this.position += 2;

            while (/[0-9a-fA-F_]/.test(this.source[this.position] ?? "")) {
                this.position++;
            }
        } else {
            while (/[0-9_.]/.test(this.source[this.position] ?? "")) {
                this.position++;
            }

            if (/[eE]/.test(this.source[this.position] ?? "")) {
                this.position++;

                if (/[+-]/.test(this.source[this.position] ?? "")) {
                    this.position++;
                }

                while (/[0-9_]/.test(this.source[this.position] ?? "")) {
                    this.position++;
                }
            }
        }

        this.push("number", this.source.slice(start, this.position), start, this.position);
    }

    private readQuotedString(quote: string): void {
        const start = this.position;
        this.position++;

        let closed = false;

        while (this.position < this.source.length) {
            const char = this.source[this.position];

            if (char === "\\") {
                this.position += 2;
                continue;
            }

            if (char === "\n" && quote !== "`") {
                break;
            }

            this.position++;

            if (char === quote) {
                closed = true;
                break;
            }
        }

        const contentEnd = closed ? this.position - 1 : this.position;

        this.tokens.push({
            kind: "string",
            value: this.source.slice(start + 1, contentEnd),
            start,
            end: this.position,
            contentStart: start + 1,
            contentEnd,
            closed,
        });
    }

    private readLongString(): void {
        const start = this.position;
        const level = this.longBracketLevel(this.position);
        const contentStart = this.position + level + 2;
        const ending = this.findLongBracketEnd(contentStart, level);

        this.position = ending.end;

        this.tokens.push({
            kind: "string",
            value: this.source.slice(contentStart, ending.contentEnd),
            start,
            end: this.position,
            contentStart,
            contentEnd: ending.contentEnd,
            closed: ending.closed,
        });
    }

    private readSymbol(): void {
        const start = this.position;
        const symbol = symbols.find((candidate) => this.source.startsWith(candidate, start));
        const value = symbol ?? this.source[start];

        this.position += value.length;
        this.push("symbol", value, start, this.position);
    }

    private longBracketLevel(position: number): number {
        let cursor = position + 1;

        while (this.source[cursor] === "=") {
            cursor++;
        }

        return this.source[cursor] === "[" ? cursor - position - 1 : -1;
    }

    private findLongBracketEnd(from: number, level: number): { end: number; contentEnd: number; closed: boolean } {
        const closing = "]" + "=".repeat(level) + "]";
        const index = this.source.indexOf(closing, from);

        if (index === -1) {
            return { end: this.source.length, contentEnd: this.source.length, closed: false };
        }

        return { end: index + closing.length, contentEnd: index, closed: true };
    }

    private push(kind: TokenKind, value: string, start: number, end: number): void {
        this.tokens.push({ kind, value, start, end, contentStart: start, contentEnd: end, closed: true });
    }
}

function isNameStart(char: string): boolean {
    return /[A-Za-z_]/.test(char);
}

function isNamePart(char: string): boolean {
    return /[A-Za-z0-9_]/.test(char);
}

function isDigit(char: string): boolean {
    return char >= "0" && char <= "9";
}