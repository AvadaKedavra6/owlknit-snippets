/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import { Range } from "vscode-languageserver";
import { TextDocument } from "vscode-languageserver-textdocument";
import { DocumentAnalysis } from "../analysis/document";
import { Span } from "../luau/ast";
import { OwlSettings } from "./settings";

export interface FeatureContext {
    analysis: DocumentAnalysis;
    document: TextDocument;
    settings: OwlSettings;
}

export function rangeOf(document: TextDocument, span: Span): Range {
    return {
        start: document.positionAt(span.start),
        end: document.positionAt(span.end),
    };
}