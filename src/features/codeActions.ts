/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import { CodeAction, CodeActionKind, Diagnostic } from "vscode-languageserver";
import { DiagnosticData } from "./diagnostics";

export function provideCodeActions(uri: string, diagnostics: Diagnostic[]): CodeAction[] {
    const actions: CodeAction[] = [];

    for (const diagnostic of diagnostics) {
        const data = diagnostic.data as DiagnosticData | undefined;

        if (diagnostic.source !== "OwlKnit" || !data?.fixes) {
            continue;
        }

        data.fixes.forEach((fix, index) => {
            actions.push({
                title: fix.title,
                kind: CodeActionKind.QuickFix,
                diagnostics: [diagnostic],
                isPreferred: index === 0,
                edit: { changes: { [uri]: fix.edits } },
            });
        });
    }

    return actions;
}