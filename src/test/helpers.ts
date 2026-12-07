/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import { readFileSync } from "fs";
import * as path from "path";
import { TextDocument } from "vscode-languageserver-textdocument";
import { AnalysisHost } from "../analysis/host";
import { ProjectIndex } from "../analysis/project";
import { FeatureContext } from "../features/context";
import { defaultSettings } from "../features/settings";
import { TypeRegistry } from "../types/registry";

export const definitionsPath = path.join(__dirname, "..", "..", "definitions", "owlknit.d.luau");

const registry = TypeRegistry.fromDefinitions(readFileSync(definitionsPath, "utf8"), "owlknit-definitions");

export const coinService = `local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Owl = require(ReplicatedStorage.OwlKnit)

--- Gives coins to players.
local CoinService = Owl.CreateService({
	Name = "CoinService",
	Client = {
		CoinsChanged = Owl.CreateSignal(),
		Coins = Owl.CreateProperty(0),
		GetCoins = Owl.Remote(function(self, plr: Player, amount: number)
			return amount
		end, { Args = { "number" } }),
	},
})

function CoinService:OwlInit()
	self.Ready = true
end

function CoinService:AddCoins(plr: Player, amount: number)
	self.Client.CoinsChanged:Fire(plr, amount)
end

return CoinService
`;

export class TestProject {
    readonly project = new ProjectIndex();
    readonly host = new AnalysisHost(this.project, registry);

    constructor() {
        this.add("/game/src/server/Services/CoinService.luau", coinService);
    }

    add(filePath: string, text: string): FeatureContext {
        const uri = `file://${filePath}`;
        this.project.update(uri, filePath, text);

        const analysis = this.host.analysisOf(uri);

        if (!analysis) {
            throw new Error(`Could not analyse ${filePath}`);
        }

        return { analysis, document: TextDocument.create(uri, "luau", 1, text), settings: defaultSettings };
    }

    withCursor(filePath: string, textWithCursor: string): { context: FeatureContext; offset: number } {
        const offset = textWithCursor.indexOf("|");
        const text = textWithCursor.slice(0, offset) + textWithCursor.slice(offset + 1);

        return { context: this.add(filePath, text), offset };
    }
}

export const controllerHeader = `local Owl = require(game.ReplicatedStorage.OwlKnit)
local HUDController = Owl.CreateController({ Name = "HUDController" })
`;