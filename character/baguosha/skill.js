import { lib, game, ui, get, ai, _status } from "../../noname.js";

/** @type { importCharacterConfig['skill'] } */
const skills = {
    bgs_jia: {
        trigger: {
			global: ["phaseBefore", "addToExpansionAfter"],
            player: ["phaseZhunbeiBegin", "phaseJieshuBegin"],
        },
        forced: true,
        locked: true,
        async content(event, trigger, player) {
            if (event.triggername === "phaseBefore" && game.phaseNumber === 0) {
                await player.draw();
                const hs = player.getCards("h");
                if (!hs.length) {
                    return;
                }
                const result = hs.length == 1 ? { bool: true, cards: hs } : await player.chooseCard("h", true, "选择一张牌作为【假】").forResult();
                if (result?.bool && result?.cards?.length) {
                    const next = player.addToExpansion(result.cards, "gain2");
                    next.gaintag.add(event.name);
                    await next;
                }
            }
            if (event.triggername === "phaseZhunbeiBegin") {
                const {
                    result: { bool },
                } = await player.chooseBool("是否展示牌堆顶一张牌，并置于武将牌上作为【假】？");
                if (bool) {
                    const cards = get.cards(1, false);
                    await game.cardsGotoOrdering(cards);
                    await player.showCards(cards);
                    const next = player.addToExpansion(cards, "gain2");
                    next.gaintag.add(event.name);
                    await next;
                }
            }
            if (event.triggername === "phaseJieshuBegin") {
                const exps = player.getExpansions(event.name);
                if (exps.length) {
                    const { result } = await player
                        .chooseCardButton("是否移除一张【假】并摸一张牌？", player.getExpansions(event.name));
                    if (result?.bool && result?.links?.length) {			
                        await player.loseToDiscardpile(result.links);
                        await player.draw();
                    }
                }
            }
            if (event.triggername === "addToExpansionAfter") {
                const count = player.countExpansions(event.name);
                if (count > 3) {
                    const discardCount = count - 3;
                    const hs = player.getCards("h");
                    if (hs.length <= discardCount) {
                        await player.discard(hs);
                    }
                    else {
                        await player.chooseToDiscard("h", discardCount, true);
                    }

                    const { result } = await player
                        .chooseCardButton(`请选择移除${discardCount}张【假】`, player.getExpansions(event.name), discardCount);
                    if (result?.bool && result?.links?.length) {            
                        await player.loseToDiscardpile(result.links);
                    }
                }
            }
        },
		marktext: "假",
		intro: {
			content: "expansion",
			markcount: "expansion",
		},
    },
    bgs_tiaolian: {
        enable: "phaseUse",
        usable: 1,
        filterTarget: function (card, player, target) {
            return target != player;
        },
        async content(event, trigger, player) {
            const target = event.target;
            const cards = get.cards(1, false);
            await game.cardsGotoOrdering(cards);
            await target.showCards(cards);
            const next = target.addToExpansion(cards, "gain2");
            next.gaintag.add(event.name);
            await next;
            const { result } = await target.
                chooseToUse(function (card, player, event) {
                    if (get.name(card) != "sha") return false;
                    return lib.filter.filterCard.apply(this, arguments);
                }, "跳脸：对" + get.translation(player) + "使用一张【杀】，或受到其1点伤害")
                .set("targetRequired", true)
                .set("complexSelect", true)
				.set("complexTarget", true)
				.set("filterTarget", function (card, player, target) {
					if (target != _status.event.sourcex && !ui.selected.targets.includes(_status.event.sourcex)) {
						return false;
					}
					return lib.filter.filterTarget.apply(this, arguments);
				})
                .set("sourcex", player);
            if (!result.bool) {
                target.damage(1, player);
            }
        }
    },
    bgs_bizhan: {
        enable: "phaseUse",
        filter(event, player) {
            return player.countExpansions("bgs_jia") > 0;
        },
        async content(event, trigger, player) {
            const {
                result
            } = await player
                .chooseButtonTarget({
                    createDialog: ["请选择任意张【假】置于目标的武将牌上", player.getExpansions("bgs_jia")],
                    selectButton: [1, player.countExpansions("bgs_jia")],
                    filterTarget(card, player, target) {
                        return target != player;
                    },
                    selectTarget: 1,
                    complexSelect: true,
                });
            if (result.bool && result.links?.length && result.targets?.length) {
                const target = result.targets[0];
                const count = result.links.length + target.countExpansions("bgs_jia");
                const next = target.addToExpansion(result.links, "gain2", player);
                next.gaintag.add("bgs_bizhan");
                await next;

                if (count > 3) {
                    player.addTempSkill("bgs_bizhan2", { player: "phaseBeginStart" });
                }
            }
        }
    },
    bgs_bizhan2: {
        mod: {
            targetEnabled(card, player, target, now) {
                if (card.name == "sha" || get.type(card) == "trick") return false;
            }
        },
		charlotte: true,
    },
    bgs_mangfu: {
        mod: {
            cardname(card) {
                if (get.type(card, undefined, false) == "trick" && 
                    card.name != "juedou" &&
                    card.name != "nanman" &&
                    card.name != "wanjian" &&
                    card.name != "huogong" &&
                    card.name != "shandian"
                ) return "sha";
            }
        }
    },
    bgs_jingchechuji: {
        enable: "phaseUse",
        usable: 1,
        filter(card, player) {
            return player.countExpansions("bgs_jia") > 0;
        },
        async content(event, trigger, player) {
            const count = player.countExpansions("bgs_jia");
            player.loseToDiscardpile(player.getExpansions("bgs_jia"));
            player.addTempSkill("jingchechuji2", { player: "phaseUseAfter" });
            player.storage.jingchechuji = count;
        }
    },
    jingchechuji2: {
        mod: {
            targetInRange(card, player, target, now) {
				if (card.name == "sha") {
					return true;
				}
			},
			selectTarget(card, player, range) {
				if (card.name == "sha" && range[1] != -1) {
					range[1] += player.storage.jingchechuji;
				}
			},
			cardUsable(card, player, num) {
				if (card.name == "sha") {
					return Infinity;
				}
			},
        },
		charlotte: true,
    }
};

export default skills;
