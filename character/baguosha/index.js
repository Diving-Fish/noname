import { lib, game, ui, get, ai, _status } from "../../noname.js";
import characters from "./character.js";
import skills from "./skill.js";
import translates from "./translate.js";

game.import("character", function () {
	return {
		name: "baguosha",
		connect: true,
		character: { ...characters },
		skill: { ...skills },
		translate: { ...translates },
	};
});
