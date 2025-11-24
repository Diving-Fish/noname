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
                    next.gaintag.add("bgs_jia");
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
                    next.gaintag.add("bgs_jia");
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
            next.gaintag.add("bgs_jia");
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
    ,
    // ================= 懒狗 =================
    bgs_nuli: {
        trigger: { player: "phaseJieshuBegin" },
        filter(event, player) {
            return player.countExpansions("bgs_jia") > 0 && !player.hasSkill("bgs_nuli_used");
        },
        async content(event, trigger, player) {
            // TODO: 每轮限一次控制；当前仅一次选项
            const { result } = await player.chooseBool("是否发动【努力】，移除所有“假”并摸等量的牌然后执行一个额外回合？");
            if (!result.bool) return;
            const exps = player.getExpansions("bgs_jia");
            const count = exps.length;
            if (count) await player.loseToDiscardpile(exps);
            await player.draw(count);
            player.addTempSkill("bgs_nuli_used", "roundStart");
            player.insertPhase(event.name); // 直接插入额外回合
        }
    },
    bgs_toulan: {
        trigger: { player: "phaseBegin" },
        async content(event, trigger, player) {
            // 选择跳过的阶段，占位实现四种分支
            const options = ["判定阶段", "摸牌阶段", "出牌阶段", "弃牌阶段", "取消"];
            const map = {
                "判定阶段": "phaseJudge",
                "摸牌阶段": "phaseDraw",
                "出牌阶段": "phaseUse",
                "弃牌阶段": "phaseDiscard",
            };
            const { result } = await player.chooseControl(options).set("prompt", "偷懒：选择要跳过的一个阶段");
            if (!result.control || result.control === "取消") return;
            const phase = map[result.control];
            player.skip(phase);
            // 额外效果占位
            if (phase === "phaseJudge") {
                // 置一张牌为假
                const { result: res2 } = await player.chooseCard("h", true, "将一张手牌作为“假”置于武将牌上");
                if (res2.bool) {
                    const next = player.addToExpansion(res2.cards, "gain2");
                    next.gaintag.add("bgs_jia");
                    await next;
                }
            } else if (phase === "phaseDraw") {
                const count = player.countExpansions("bgs_jia");
                if (count > 0) {
                    const cards = get.cards(count, false);
                    await game.cardsGotoOrdering(cards);
                    await player.showCards(cards);
                    const next = player.addToExpansion(cards, "gain2");
                    next.gaintag.add("bgs_jia");
                    await next;
                }
            } else if (phase === "phaseUse") {
                const exps = player.getExpansions("bgs_jia");
                const count = exps.length;
                if (count) {
                    await player.loseToDiscardpile(exps);
                    // 对至多X名角色造成1点伤害
                    const targets = game.filterPlayer(p => p !== player);
                    if (targets.length) {
                        const { result: res3 } = await player.chooseTarget(`选择至多${count}名角色造成1点伤害`, true, (card, player, target) => target !== player)
                            .set("selectTarget", [1, Math.min(count, targets.length)]);
                        if (res3.bool && res3.targets?.length) {
                            for (const t of res3.targets) t.damage(1, player);
                        }
                    }
                }
            } else if (phase === "phaseDiscard") {
                const handCount = player.countCards("h");
                if (handCount > 0) {
                    const cards = get.cards(handCount, false);
                    await game.cardsGotoOrdering(cards);
                    await player.showCards(cards);
                    const next = player.addToExpansion(cards, "gain2");
                    next.gaintag.add("bgs_jia");
                    await next;
                }
            }
        }
    },
    // ================= 吧主甲 =================
    bgs_jiaxiatia: {
        trigger: { player: "phaseZhunbeiBegin" },
        async content(event, trigger, player) {
            // 其他角色可选择交给你一张“假”或置于你武将牌上——占位实现：自动询问所有拥有“假”的角色
            for (const other of game.filterPlayer(p => p !== player && p.countExpansions("bgs_jia") > 0)) {
                const exps = other.getExpansions("bgs_jia");
                const { result } = await other.chooseBool(`是否响应【假一下】将你的1张“假”给予或转移给${get.translation(player)}？`);
                if (result.bool) {
                    const card = exps[0];
                    // 50% 概率给到手 / 放到武将牌（占位随机）
                    if (Math.random() < 0.5) {
                        await other.loseToDiscardpile([card]);
                        player.gain(card, "gain2");
                    } else {
                        await other.loseToDiscardpile([card]);
                        const next = player.addToExpansion([card], "gain2");
                        next.gaintag.add("bgs_jia");
                        await next;
                    }
                }
            }
        }
    },
    bgs_didiwei: {
        trigger: { player: ["phaseDrawBegin", "phaseJieshuBegin"] },
        forced: true,
        locked: true,
        async content(event, trigger, player) {
            const count = player.countExpansions("bgs_jia");
            if (event.triggername === "phaseDrawBegin" && count > 0) {
                trigger.num += count; // 增加摸牌数
            }
            if (event.triggername === "phaseJieshuBegin" && count > 0) {
                await player.chooseToDiscard("h", count, true);
            }
        }
    },
    bgs_tiantian: {
        trigger: { global: "phaseBegin" },
        filter(event, player) {
            return event.player !== player && event.player.countExpansions("bgs_jia") > 0;
        },
        async content(event, trigger, player) {
            const target = trigger.player;
            const exps = target.getExpansions("bgs_jia");
            if (!exps.length) return;
            const card = exps[0];
            await target.loseToDiscardpile([card]);
            target.damage(1, player);
        }
    },
    bgs_chishupi: {
        trigger: { player: "dying" },
        limited: true,
        mark: true,
        intro: { content: "limited" },
        filter(event, player) {
            return player.countExpansions("bgs_jia") > 0 || player.countCards("h") > 0;
        },
        async content(event, trigger, player) {
            const exps = player.getExpansions("bgs_jia");
            const fakeCount = exps.length;
            const handCount = player.countCards("h");
            if (handCount) await player.discard(player.getCards("h"));
            if (fakeCount) await player.loseToDiscardpile(exps);
            if (fakeCount > 0) {
                player.recoverTo(fakeCount); // 假设存在 recoverTo 方法；若无可替换为多次 recover
                await player.draw(fakeCount);
            }
        }
    },
    // ================= 学弟 =================
    bgs_zaoqi: {
        trigger: { player: "gameStart" },
        async content(event, trigger, player) {
            player.insertPhase(event.name); // 额外出牌阶段
        }
    },
    bgs_zaoshui: {
        trigger: { player: "phaseZhunbeiBegin" },
        async content(event, trigger, player) {
            if (player.countExpansions("bgs_jia") === 0) return;
            const { result } = await player.chooseBool("是否发动【早睡】，移除一张“假”并跳过除摸牌阶段外的所有阶段？");
            if (!result.bool) return;
            const exps = player.getExpansions("bgs_jia");
            const card = exps[0];
            await player.loseToDiscardpile([card]);
            // 跳过列表：判定、出牌、弃牌
            player.skip("phaseJudge");
            player.skip("phaseUse");
            player.skip("phaseDiscard");
        }
    },
    bgs_cehua: {
        trigger: { global: "phaseBegin" }, // 粗略：轮询检测觉醒条件
        filter(event, player) {
            if (player.awakenedSkills?.includes?.("bgs_cehua")) return false;
            // 场上“假”总数统计
            let total = 0;
            for (const p of game.filterPlayer()) total += p.countExpansions("bgs_jia");
            return total > 16 || player.isDying?.();
        },
        async content(event, trigger, player) {
            player.awakenSkill?.(event.name);
            player.removeSkill("bgs_zaoqi");
            player.removeSkill("bgs_zaoshui");
            player.recover(3);
            player.addSkill("bgs_yinmou");
        }
    },
    bgs_yinmou: {
        trigger: { global: "phaseJieshuBegin" },
        filter(event, player) {
            return event.player !== player && event.player.countExpansions("bgs_jia") > 0 && player.countCards("h") > 0;
        },
        async content(event, trigger, player) {
            const target = trigger.player;
            const { result } = await player.chooseCard("h", 1, true, "阴谋：弃置1张牌并移除其一张“假”迫使其做出选择");
            if (!result.bool) return;
            await player.discard(result.cards);
            const exps = target.getExpansions("bgs_jia");
            if (!exps.length) return;
            await target.loseToDiscardpile([exps[0]]);
            const options = ["交给你并对你指定一人使用杀", "弃置1牌并失去1体力", "令你摸牌"];
            const { result: res2 } = await target.chooseControl(options).set("prompt", "阴谋：请选择一项");
            const totalFake = game.filterPlayer().reduce((sum, p) => sum + p.countExpansions("bgs_jia"), 0);
            if (res2.control === options[0]) {
                // 交给你一张“假” -> 若没有再给手牌一张
                if (target.countExpansions("bgs_jia") > 0) {
                    const fake = target.getExpansions("bgs_jia")[0];
                    await target.loseToDiscardpile([fake]);
                    player.gain(fake, "gain2");
                } else if (target.countCards("h") > 0) {
                    player.gain(target.getCards("h")[0], target, "giveAuto");
                }
                // 对你指定一名角色使用杀
                const { result: res3 } = await target.chooseTarget("选择一名角色使用杀", true, (card, player, t) => t !== target);
                if (res3.bool && res3.targets?.length) {
                    target.useCard({ name: "sha" }, res3.targets);
                }
            } else if (res2.control === options[1]) {
                if (target.countCards("h") > 0) await target.chooseToDiscard("h", 1, true);
                target.loseHp?.(1) || target.damage?.("nocard");
            } else if (res2.control === options[2]) {
                const drawCount = Math.ceil(totalFake / 2);
                await player.draw(drawCount);
            }
        }
    },
    // ================= 老固 =================
    bgs_duanya: {
        enable: "phaseUse",
        filter(card, player) { return false; }, // 主动部分无；使用牌时触发
        trigger: { player: "useCardToPlayered" },
        filter(event, player) {
            const card = event.card;
            if (!card) return false;
            // 仅唯一目标
            return event.targets?.length === 1 && (get.type(card) === "trick" || card.name === "sha");
        },
        async content(event, trigger, player) {
            const card = trigger.card;
            const firstTarget = trigger.targets[0];
            const { result } = await player.chooseTarget("断崖：选择额外一名目标", true, (c, p, t) => t !== firstTarget && t !== player);
            if (!result.bool || !result.targets?.length) return;
            const extra = result.targets[0];
            trigger.targets.push(extra);
            // 判定两个目标，♠ 取消对该目标的效果
            for (const t of [firstTarget, extra]) {
                const judge = await t.judge((j) => get.suit(j) !== "spade").set("judge2", (j) => get.suit(j) === "spade");
                if (judge.bool === false) {
                    trigger.targets.remove(t);
                    game.log(t, "受到断崖影响，牌失效");
                }
            }
        }
    },
    bgs_jiuwo: {
        trigger: { global: "phaseUseBegin" },
        usable: 1,
        filter(event, player) {
            return event.player !== player && player.countExpansions("bgs_jia") > 0;
        },
        async content(event, trigger, player) {
            const target = trigger.player;
            const exps = player.getExpansions("bgs_jia");
            if (!exps.length) return;
            const count = exps.length;
            await player.loseToDiscardpile(exps);
            target.gain(exps, "gain2");
            await player.draw(count);
        }
    },
    // ================= 板导 =================
    bgs_daoyan: {
        trigger: { global: "phaseUseBegin" },
        filter(event, player) {
            return event.player !== player && game.filterPlayer(p => p.countExpansions("bgs_jia") > 0).length > 1;
        },
        async content(event, trigger, player) {
            // 选择另一名角色（A）与任意一名角色（B）交换其“假”
            const others = game.filterPlayer(p => p.countExpansions("bgs_jia") > 0);
            if (others.length < 2) return;
            const { result } = await player.chooseTarget("选择第一名有“假”的角色", true, (card, p, t) => t.countExpansions("bgs_jia") > 0 && t !== player);
            if (!result.bool) return;
            const first = result.targets[0];
            const { result: res2 } = await player.chooseTarget("选择第二名有“假”的角色", true, (card, p, t) => t.countExpansions("bgs_jia") > 0 && t !== first && t !== player);
            if (!res2.bool) return;
            const second = res2.targets[0];
            const expsA = first.getExpansions("bgs_jia");
            const expsB = second.getExpansions("bgs_jia");
            const countA = expsA.length;
            const countB = expsB.length;
            // 简化：全部互换
            if (countA) {
                await first.loseToDiscardpile(expsA);
                const next = second.addToExpansion(expsA, "gain2");
                next.gaintag.add("bgs_jia");
                await next;
            }
            if (countB) {
                await second.loseToDiscardpile(expsB);
                const next2 = first.addToExpansion(expsB, "gain2");
                next2.gaintag.add(event.name);
                await next2;
            }
            const diff = Math.abs(countA - countB);
            if (diff) await player.draw(diff);
        }
    },
    bgs_taihuaila: {
        trigger: { player: "damageEnd" },
        filter(event, player) { return event.num === 1; },
        async content(event, trigger, player) {
            const source = trigger.source;
            if (!source) return;
            const judge = await player.judge(() => true).set("judge2", card => get.color(card) === "black");
            if (get.color(judge.card) === "black") {
                if (source.countCards("he")) {
                    const { result } = await player.discardPlayerCard(source, "he", 1, true);
                    if (result.bool) {
                        // 移除其一张假
                        const exps = source.getExpansions("bgs_jia");
                        if (exps.length) await source.loseToDiscardpile([exps[0]]);
                    }
                }
            } else {
                await player.draw(1);
                const cards = get.cards(1, false);
                await game.cardsGotoOrdering(cards);
                await player.showCards(cards);
                const targets = game.filterPlayer();
                const { result: res2 } = await player.chooseTarget("选择一名角色放置“假”", true, (card, p, t) => true);
                if (res2.bool && res2.targets?.length) {
                    const next = res2.targets[0].addToExpansion(cards, "gain2");
                    next.gaintag.add("bgs_jia");
                    await next;
                } else {
                    // 未选则丢弃
                    await player.loseToDiscardpile(cards);
                }
            }
        }
    },
    // ================= 天毅 =================
    bgs_dadudu: {
        enable: "phaseUse",
        usable: 1,
        async content(event, trigger, player) {
            await player.draw(1);
            // 选择一张手牌置于武将牌或与“假”交换
            const handcards = player.getCards("h");
            if (!handcards.length) return;
            const { result } = await player.chooseCard("h", true, "选择一张手牌送入“假”或与已有“假”交换");
            if (!result.bool) return;
            const card = result.cards[0];
            if (player.countExpansions("bgs_jia") > 0) {
                const exps = player.getExpansions("bgs_jia");
                const old = exps[0];
                await player.loseToDiscardpile([old]);
                const next = player.addToExpansion([card], "gain2");
                next.gaintag.add("bgs_jia");
                await next;
                player.gain(old, "gain2");
            } else {
                const next = player.addToExpansion([card], "gain2");
                next.gaintag.add("bgs_jia");
                await next;
            }
            // 三张同花色检查
            const expsNow = player.getExpansions("bgs_jia");
            if (expsNow.length === 3) {
                const suits = expsNow.map(c => get.suit(c));
                if (suits.every(s => s === suits[0])) {
                    const suit = suits[0];
                    await player.loseToDiscardpile(expsNow);
                    if (suit === "diamond") {
                        await player.draw(4);
                        // 至少一张给他人（占位：若有他人则给第一张）
                        const others = game.filterPlayer(p => p !== player);
                        if (others.length && player.countCards("h") > 0) player.give(player.getCards("h")[0], others[0], "giveAuto");
                    } else if (suit === "club") {
                        const targets = game.filterPlayer(p => p !== player).slice(0, 3);
                        for (const t of targets) if (t.countCards("he")) await player.discardPlayerCard(t, "he", 1, true);
                    } else if (suit === "heart") {
                        const { result: r } = await player.chooseTarget("选择一名角色与其各回复1点体力", true, (card, p, t) => t !== player);
                        if (r.bool && r.targets?.length) { player.recover(1); r.targets[0].recover(1); }
                    } else if (suit === "spade") {
                        const targets = game.filterPlayer(p => p !== player).slice(0, 3);
                        for (const t of targets) t.damage(1, player);
                    }
                }
            }
        }
    },
    bgs_yingziwei: {
        trigger: { player: "loseAfter" },
        forced: true,
        filter(event, player) {
            // 回合外失去“假”
            if (_status.currentPhase === player) return false;
            return event.cards?.some?.(c => player.getExpansions("bgs_jia").includes(c));
        },
        async content(event, trigger, player) { await player.draw(1); }
    },
    // ================= 基基老师 =================
    bgs_xuanhua: {
        trigger: { player: "damageEnd" },
        async content(event, trigger, player) {
            const cards = get.cards(2, false);
            await game.cardsGotoOrdering(cards);
            await player.showCards(cards);
            const { result } = await player.chooseCardButton("选花：选择一张牌作为“假”", cards, true);
            if (!result.bool) return;
            const chosen = result.links[0];
            const other = cards.find(c => c !== chosen);
            const next = player.addToExpansion([chosen], "gain2");
            next.gaintag.add("bgs_jia");
            await next;
            await player.loseToDiscardpile([other]);
            if (player.countExpansions("bgs_jia") > 0) {
                const { result: r2 } = await player.chooseBool("是否移动一张“假”到其他角色或弃置？");
                if (r2.bool) {
                    const fake = player.getExpansions("bgs_jia")[0];
                    const { result: r3 } = await player.chooseTarget("选择一名角色，取消则弃置", (card, p, t) => t !== player).set("ai", () => 0);
                    if (r3.bool && r3.targets?.length) {
                        await player.loseToDiscardpile([fake]);
                        const n2 = r3.targets[0].addToExpansion([fake], "gain2"); n2.gaintag.add(event.name); await n2;
                    } else {
                        await player.loseToDiscardpile([fake]);
                    }
                }
            }
        }
    },
    bgs_tanqiu: {
        trigger: { player: "addToExpansionAfter" },
        filter(event, player) { return event.name === "bgs_jia"; },
        async content(event, trigger, player) {
            // 简化：记录点数唯一性
            player.storage.bgs_tanqiu_points ||= [];
            const newCards = trigger.cards || [];
            let added = 0;
            for (const c of newCards) {
                const pn = get.number(c);
                if (!player.storage.bgs_tanqiu_points.includes(pn)) {
                    player.storage.bgs_tanqiu_points.push(pn);
                    added++;
                }
            }
            if (added) {
                player.markSkill("bgs_tanqiu");
                player.storage.bgs_tanqiu_exile = (player.storage.bgs_tanqiu_exile || 0) + added;
                game.log(player, "获得", added, "个放逐标记(总数", player.storage.bgs_tanqiu_exile, ")");
            }
        },
        intro: { content(player) { return `放逐标记：${player.storage.bgs_tanqiu_exile || 0}`; } }
    },
    bgs_dujuan: {
        trigger: { player: "dying" },
        limited: true,
        mark: true,
        filter(event, player) { return true; },
        async content(event, trigger, player) {
            const { result } = await player.chooseCard("h", [0, player.countCards("h")], "杜娟：弃置任意张手牌并将手牌补至6张", true);
            if (result.bool && result.cards?.length) await player.discard(result.cards);
            const need = 6 - player.countCards("h");
            if (need > 0) await player.draw(need);
            if (!player.isDying?.()) {
                // 调整伤害来源手牌至2（占位：若 >2 弃至2；若 <2 摸至2）
                const source = trigger.source;
                if (source) {
                    const diff = source.countCards("h") - 2;
                    if (diff > 0) await source.chooseToDiscard("h", diff, true);
                    else if (diff < 0) await source.draw(-diff);
                }
            }
        }
    },
    // ================= 爱心鱼 =================
    bgs_wuwukai: {
        enable: "phaseUse",
        filterTarget(card, player, target) {
            return player.canCompare(target);
        },
        filter(event, player) {
            return player.countCards("h") > 0
                && player.countExpansions("bgs_jia") > (player.storage.bgs_wuwukai_count || 0);
        },
        async content(event, trigger, player) {
            const bool = await player.chooseToCompare(event.target).forResultBool();
            if (bool) {
                if (event.target.countCards("he")) {
                    await player.gainPlayerCard(true, event.target, "he");
                }
            } else {
                const cards = get.cards(1, false);
                await game.cardsGotoOrdering(cards);
                const next = player.addToExpansion(cards, "gain2"); next.gaintag.add("bgs_jia"); await next;
            }
            player.storage.bgs_wuwukai_count = (player.storage.bgs_wuwukai_count || 0) + 1;
            player.addTempSkill("bgs_wuwukai_reset", { player: "phaseJieshuAfter" });
        }
    },
    bgs_wuwukai_reset: {
        trigger: { player: "phaseJieshuBegin" },
        forced: true,
        charlotte: true,
        async content(event, trigger, player) {
            player.storage.bgs_wuwukai_count = 0;
        }
    },
    bgs_qingkuai: {
        mod: {
            globalFrom(from, to, distance) {
                if (from.countExpansions("bgs_jia") > 0) return distance - 1;
            }
        }
    },
    // ================= hans =================
    bgs_nuan: {
        trigger: { player: "phaseBefore" },
        async content(event, trigger, player) {
            if (event.triggername === "phaseBefore" && game.phaseNumber === 0) {
                const { result } = await player.chooseTarget("选择【暖】绑定的一名角色", true, (c, p, t) => t !== player);
                if (!result.bool) return; player.storage.bgs_nuan_target = result.targets[0];
                player.addSkill("bgs_nuan2");
            }
        }
    },
    bgs_nuan2: {
        trigger: { global: ["recoverAfter", "damageEnd"] },
        filter(event, player) {
            const t = player.storage.bgs_nuan_target; if (!t) return false;
            if (event.player !== t) return false;
            if (event.name === "recover" && _status.currentPhase !== player) return true;
            if (event.name === "damage" && event.source === t && _status.currentPhase !== player) return true;
            return false;
        },
        async content(event, trigger, player) {
            if (trigger.name === "recover") { await player.draw(1); }
            if (trigger.name === "damage") {
                const cards = get.cards(1, false); await game.cardsGotoOrdering(cards);
                const { result } = await player.chooseBool("暖：将牌堆顶一张牌作为“假”？");
                if (result.bool) { const next = player.addToExpansion(cards, "gain2"); next.gaintag.add("bgs_jia"); await next; }
            }
        }
    },
    bgs_fen: {
        enable: "phaseUse",
        filter(event, player) { return player.countCards("h") > 0 && player.countExpansions("bgs_jia") > 0; },
        async content(event, trigger, player) {
            const { result } = await player.chooseCard("h", 1, true, "粉：弃1牌并移除一张“假”令当前/自身选择效果");
            if (!result.bool) return; await player.discard(result.cards);
            const mine = player.getExpansions("bgs_jia");
            if (!mine.length) return; await player.loseToDiscardpile([mine[0]]);
            const target = _status.currentPhase || player;
            const options = ["回复1点体力", "造成1点伤害"];
            const { result: r2 } = await target.chooseControl(options).set("prompt", "粉：选择一项");
            if (r2.control === options[0]) { target.recover(1); }
            else { const { result: r3 } = await player.chooseTarget("选择伤害目标", true, (c, p, t) => t !== player && t !== target); if (r3.bool) r3.targets[0].damage(1, target); }
        }
    },
    // ================= 仙贝 =================
    bgs_jiaban: {
        trigger: { target: "useCardToTargeted" },
        filter(event, player) {
            const card = event.card; if (!card) return false;
            if (card.name === "sha") return true;
            return get.type(card) === "trick" && get.subtype(card) !== "delay";
        },
        async content(event, trigger, player) {
            await player.draw(1);
            // 标记需弃置
            player.storage.bgs_jiaban_needDiscard = (player.storage.bgs_jiaban_needDiscard || 0) + 1;
            player.addSkill("bgs_jiaban_discard");
        }
    },
    bgs_jiaban_discard: {
        trigger: { player: "useCardAfter" },
        filter(event, player) { return player.storage.bgs_jiaban_needDiscard > 0; },
        async content(event, trigger, player) {
            player.storage.bgs_jiaban_needDiscard--;
            if (player.countCards("h")) await player.chooseToDiscard("h", 1, true);
        },
        charlotte: true,
    },
    bgs_gaowan: {
        trigger: { global: "loseAfter" },
        filter(event, player) {
            if (event.type != "discard" || event.getlx === false) return false;
            if ((player.storage.bgs_gaowan_used || 0) > player.countExpansions("bgs_jia")) return false;
            if (event.player !== player) return false;
            return true;
        },
        async content(event, trigger, player) {
            const {
                result
            } = await player
                .chooseButtonTarget({
                    createDialog: ["高玩：选择一名其他角色获得你弃置的牌", trigger.cards],
                    selectButton: [1, trigger.cards.length],
                    filterTarget(card, player, target) {
                        return target != player;
                    },
                    selectTarget: 1,
                    complexSelect: true,
                });
            if (!result.bool) return;
            const target = result.targets[0];
            const cards = result.links || [];
            target.gain(cards, "gain2");
            player.storage.bgs_gaowan_used = (player.storage.bgs_gaowan_used || 0) + 1;
            player.addSkill("bgs_gaowan_reset");
        }
    },
    bgs_gaowan_reset: {
        trigger: { global: "phaseBefore" },
        forced: true,
        charlotte: true,
        async content(event, trigger, player) {
            player.storage.bgs_gaowan_used = 0;
        }
    },
    // ================= 大小姐 =================
    bgs_laoda: {
        trigger: { player: "damageEnd" },
        filter(event, player) { return event.num === 1; },
        async content(event, trigger, player) {
            const source = trigger.source; if (!source) return;
            const options = ["弃置来源牌并摸1", "移动场上一张牌", "取消"];
            const { result } = await player.chooseControl(options).set("prompt", "老大：选择一项");
            if (!result.control || result.control === "取消") return;
            if (result.control === options[0]) {
                if (source.countExpansions("bgs_jia")) {
                    const fake = source.getExpansions("bgs_jia")[0];
                    await source.loseToDiscardpile([fake]);
                } else if (source.countCards("h")) {
                    await player.discardPlayerCard(source, "h", 1, true);
                }
                await player.draw(1);
            } else if (result.control === options[1]) {
                // 简化：移动一张“假”从任意角色至另一名角色
                const holders = game.filterPlayer(p => p.countExpansions("bgs_jia") > 0);
                if (holders.length >= 1) {
                    const { result: r2 } = await player.chooseTarget("选择来源角色", true, (c, p, t) => t.countExpansions("bgs_jia") > 0);
                    if (r2.bool) {
                        const from = r2.targets[0];
                        const card = from.getExpansions("bgs_jia")[0];
                        await from.loseToDiscardpile([card]);
                        const { result: r3 } = await player.chooseTarget("选择目标角色", true, (c, p, t) => t !== from);
                        if (r3.bool) {
                            const next = r3.targets[0].addToExpansion([card], "gain2"); next.gaintag.add("bgs_jia"); await next;
                        }
                    }
                }
            }
        }
    },
    bgs_boshi: {
        trigger: { player: "equipAfter" },
        async content(event, trigger, player) {
            const card = trigger.card; if (!card) return;
            const subtype = get.subtype(card);
            if (subtype === "equip1") { // 武器
                const { result } = await player.chooseTarget("博士：选择武器额外使用杀的目标", true, (c, p, t) => player.inRange(t));
                if (result.bool) player.useCard({ name: "sha" }, result.targets);
            } else if (subtype === "equip2") { // 防具
                if (player.countCards("h")) {
                    const { result } = await player.chooseBool("防具触发：弃1牌并回复1体力？");
                    if (result.bool) { await player.chooseToDiscard("h", 1, true); player.recover(1); }
                }
            } else if (subtype === "equip3" || subtype === "equip4") { // 坐骑
                const x = player.countExpansions("bgs_jia");
                if (x > 0 && player.countCards("h") >= x) {
                    const { result } = await player.chooseBool(`坐骑触发：弃置${x}张牌并摸${x}张牌？`);
                    if (result.bool) { await player.chooseToDiscard("h", x, true); await player.draw(x); }
                }
            } else if (subtype === "equip5") { // 宝物
                await player.draw(2);
            }
        }
    },
    // ================= 老大爷 =================
    bgs_zhengfu: {
        mod: { targetInRange(card, player, target, now) { if (card.name === "sha") return true; }, ignoreArmor: true },
        locked: true,
        charlotte: true,
    },
    bgs_caogun: {
        trigger: { player: "useCardToPlayered" },
        filter(event, player) { return event.card?.name === "sha" && player.countExpansions("bgs_jia") > 0 && !player.storage.bgs_caogun_used; },
        async content(event, trigger, player) {
            player.storage.bgs_caogun_used = true;
            const exps = player.getExpansions("bgs_jia");
            if (!exps.length) return;
            const { result } = await player.chooseCardButton("草枪：选择要移除的“假”数量", exps).set("selectButton", [1, exps.length]);
            if (!result.bool) return; const chosen = result.links;
            await player.loseToDiscardpile(chosen);
            const num = chosen.length;
            if (num >= 1) trigger.extra_eff_sha_notCount = true;
            if (num >= 2) trigger.directHit = true;
            if (num === 3) { player.addTempSkill("bgs_caogun_buff", "phaseUseEnd"); }
        }
    },
    bgs_caogun_buff: { trigger: { player: "damageBegin2" }, forced: true, filter(e, p) { return e.card?.name === "sha"; }, content(e, t, p) { e.num++; } },
    bgs_qiangzheng: {
        trigger: { player: "useCardToPlayered" },
        filter(event, player) { return event.targets?.length > 0 && !player.storage.bgs_qiangzheng_roundMark; },
        async content(event, trigger, player) {
            player.storage.bgs_qiangzheng_roundMark = true;
            const target = trigger.targets[0];
            if (target.countCards("h")) {
                const { result } = await player.chooseBool("强征：获得其一张手牌？否则将其一张手牌作为“假”");
                if (result.bool) { await player.discardPlayerCard(target, "h", 1, true).then(res => { if (res.cards) player.gain(res.cards, "gain2"); }); }
                else {
                    const { result: r2 } = await player.discardPlayerCard(target, "h", 1, true);
                    if (r2.cards) { const next = player.addToExpansion(r2.cards, "gain2"); next.gaintag.add("bgs_jia"); await next; }
                }
            }
        }
    },
    // ================= 大耳兽 =================
    bgs_duimu: {
        trigger: { player: "useCardToPlayered" },
        async content(event, trigger, player) {
            const { result } = await player.chooseBool("堆墓：是否将一张手牌作为“假”？");
            if (!result.bool || !player.countCards("h")) return;
            const { result: r2 } = await player.chooseCard("h", true, "选择一张手牌作为“假”");
            if (r2.bool) { const next = player.addToExpansion(r2.cards, "gain2"); next.gaintag.add("bgs_jia"); await next; }
        }
    },
    bgs_jianSuo: {
        trigger: { player: "phaseZhunbeiBegin" },
        filter(e, p) { return p.countExpansions("bgs_jia") > 0; },
        async content(e, t, p) { const fake = p.getExpansions("bgs_jia")[0]; await p.loseToDiscardpile([fake]); p.gain(fake, "gain2"); }
    },
    bgs_jinhua: {
        trigger: { player: "phaseUseBegin" },
        filter(e, p) { const ex = p.getExpansions("bgs_jia"); if (ex.length !== 3) return false; const nums = ex.map(c => get.number(c)).sort((a, b) => a - b); return nums[0] + 1 === nums[1] && nums[1] + 1 === nums[2]; },
        async content(e, t, p) {
            const ex = p.getExpansions("bgs_jia"); await p.loseToDiscardpile(ex);
            const options = ["不可被目标", "指定角色失效"];
            const { result } = await p.chooseControl(options).set("prompt", "进化：选择效果");
            if (result.control === options[0]) { p.addTempSkill("bgs_jinhua_protect", "phaseUseAfter"); }
            else { const { result: r2 } = await p.chooseTarget("选择一名角色", true, (c, pl, t) => t !== pl); if (r2.bool) { const tgt = r2.targets[0]; tgt.addTempSkill("bgs_jinhua_disable", "phaseUseAfter"); p.addTempSkill("bgs_jinhua_range", "phaseUseAfter"); } }
        }
    },
    bgs_jinhua_protect: { mod: { targetEnabled(card, player, target) { if (target === player && (card.name == "sha" || get.type(card) === "trick")) return false; } }, charlotte: true },
    bgs_jinhua_range: { mod: { globalFrom(player, target, d) { return -Infinity; }, cardUsable(card, p, n) { if (card.name === "sha") return Infinity; } }, charlotte: true },
    bgs_jinhua_disable: { charlotte: true },
    // ================= 水鱼 =================
    bgs_jingong: { locked: true, charlotte: true },
    bgs_jiagou: {
        enable: "phaseUse",
        usable: 2,
        filter(event, player) { return player.countCards("h") > 0; },
        async content(e, t, p) {
            const { result } = await p.chooseCard("h", true, "架构：弃置一张牌并选择一名其他角色弃置其一张牌作为“假”");
            if (!result.bool) return; await p.discard(result.cards);
            const { result: r2 } = await p.chooseTarget("选择一名其他角色", true, (c, pl, t) => t !== pl && t.countCards("he") > 0);
            if (!r2.bool) return; const target = r2.targets[0];
            const { result: r3 } = await p.discardPlayerCard(target, "he", 1, true);
            if (r3.cards) { const next = p.addToExpansion(r3.cards, "gain2"); next.gaintag.add(e.name); await next; }
        }
    },
    bgs_jiqiao: {
        trigger: { player: ["chooseToUseBegins", "chooseToRespondBegin"] },
        filter(e, p) { return p.countExpansions("bgs_jia") > 0; },
        async content(e, t, p) { const fake = p.getExpansions("bgs_jia")[0]; await p.loseToDiscardpile([fake]); e.result = { bool: true, card: { name: "sha" } }; }
    },
    // ================= mio =================
    bgs_haosheng: {
        trigger: { target: "useCardToTargeted" },
        forced: true,
        locked: true,
        filter(event, player) {
            return event.card?.name === "sha" && _status.currentPhase !== player;
        },
        content(event, trigger, player) {
            // 标记本轮被杀命中，用于下回合开始加伤
            player.storage.bgs_haosheng_hit = true;
        }
    },
    bgs_haosheng_gain: {
        trigger: { player: "phaseBegin" },
        filter(e, p) { return p.storage.bgs_haosheng_hit; },
        async content(e, t, p) { p.storage.bgs_haosheng_hit = false; p.addTempSkill("bgs_haosheng_buff", "phaseEnd"); },
        charlotte: true,
    },
    bgs_haosheng_buff: {
        trigger: { source: "damageBegin2" },
        forced: true,
        filter(e, p) { return e.card && get.type(e.card) === "trick"; },
        content(e, t, p) { e.num++; },
        charlotte: true,
    },
    bgs_niaoqi: {
        trigger: { player: "phaseBegin" },
        async content(e, t, p) {
            // 检查本轮是否被“杀”指过目标；若没有则可弃假摸牌
            if (p.storage.bgs_niaoqi_targeted) { p.storage.bgs_niaoqi_targeted = false; return; }
            const exps = p.getExpansions("bgs_jia"); if (!exps.length) return;
            const { result } = await p.chooseCardButton("鸟栖：选择要弃置的“假”", exps).set("selectButton", [1, exps.length]);
            if (!result.bool) return; const chosen = result.links; await p.loseToDiscardpile(chosen); await p.draw(chosen.length);
        }
    },
    bgs_niaoqi_mark: {
        trigger: { target: "useCardToTargeted" },
        filter(e, p) { return e.card?.name === "sha"; },
        content(e, t, p) { p.storage.bgs_niaoqi_targeted = true; },
        charlotte: true,
    },
    // ================= NADU =================
    bgs_rulai: {
        trigger: { player: "phaseBefore" },
        async content(e, t, p) {
            // 选择一名其他角色 视为使用铁索连环 目标包括其与自己
            const { result } = await p.chooseTarget("如来：选择一名其他角色", true, (c, pl, tg) => tg !== pl);
            if (!result.bool) return; const target = result.targets[0];
            // 简化：令双方横置 (link 标记)
            [p, target].forEach(x => { if (!x.isLinked) x.link(true); else x.link(false); });
            // 统计横置角色数
            let x = 0; for (const pl of game.filterPlayer()) if (pl.isLinked) x++;
            const options = ["摸牌并弃1", "回复并失去上限"];
            const { result: r2 } = await p.chooseControl(options).set("prompt", "如来：选择一项 (X=" + x + ")");
            if (r2.control === options[0]) { await p.draw(x); if (p.countCards("h")) await p.chooseToDiscard("h", 1, true); }
            else { p.recover(1); if (x > 0) { p.loseMaxHp ? (p.loseMaxHp(x)) : (p.maxHp = Math.max(1, p.maxHp - x)); } }
        }
    },
    bgs_guizhen: {
        trigger: { player: "addToExpansionAfter" },
        forced: true,
        locked: true,
        filter(e, p) { return e.name === "bgs_jia" && e.cards && e.cards.length > 0; },
        async content(e, t, p) {
            if (!p.isLinked) { // 未横置则弃置刚获得的“假”并再发动如来
                await p.loseToDiscardpile(e.cards);
                const fakeEvent = { player: p, name: "phaseBefore" }; // 直接再次调用如来效果
                await game.createEvent("bgs_rulai_repeat", false).setContent(async evt => { p.getSkills().includes("bgs_rulai") && await p.triggerSkill("bgs_rulai"); });
            }
        }
    },
    // ================= 老蛋 =================
    bgs_geini: {
        trigger: { global: "useCardToPlayered" },
        usable: 1,
        filter(e, p) { return e.card && (e.card.name === "sha" || get.tag(e.card, "damage")); },
        async content(e, t, p) {
            // 顶牌作为“假”
            const card = get.cards(1, false); await game.cardsGotoOrdering(card); const { result } = await p.chooseBool("给你：是否将顶牌作为“假”并取消若干目标？");
            if (!result.bool) return; const { result: r2 } = await p.chooseTarget("选择放置“假”的角色", true, (c, pl, tg) => true); if (r2.bool) { const next = r2.targets[0].addToExpansion(card, "gain2"); next.gaintag.add(e.name); await next; }
            // 取消任意个目标
            if (e.targets && e.targets.length) { const { result: r3 } = await p.chooseTarget("选择需要取消的目标（可多选）", (c, pl, tg) => e.targets.includes(tg)).set("selectTarget", [1, e.targets.length]); if (r3.bool) { e.targets.removeArray(r3.targets); game.log(p, "取消了部分目标"); } }
        }
    },
    bgs_keu: {
        trigger: { target: "useCardToTargeted" },
        filter(e, p) { return e.card?.name === "sha"; },
        async content(e, t, p) {
            const source = e.player; if (!source) return; const res = await p.pindian(source, e.name); if (!res) return; if (res.result === "win") { e.targets.remove(p); game.log(p, "取消了此杀对其的结算"); } else { const { result: r2 } = await p.chooseTarget("选择接收拼点牌的角色", true, (c, pl, tg) => true); if (r2.bool) r2.targets[0].gain([res.cards.p2], "gain2"); }
        }
    },
    // ================= 鬼灯 =================
    bgs_bulai: {
        trigger: { target: ["useCardToTargeted", "useCardToTarget"], },
        filter(e, p) { if (!e.card) return false; const isSha = e.card.name === "sha"; const isTrick = get.type(e.card) === "trick" && get.subtype(e.card) !== "delay" && e.targets?.length === 1; return isSha || isTrick; },
        async content(e, t, p) {
            const source = e.player; if (!source) return; const isSha = e.card.name === "sha"; if (isSha) { if (p.countExpansions("bgs_jia") >= source.countExpansions("bgs_jia") && (p.storage.bgs_bulai_sha_used || 0) < 2) { const { result } = await p.chooseBool("不来：弃1“假”令此杀无效？"); if (result.bool) { const fake = p.getExpansions("bgs_jia")[0]; await p.loseToDiscardpile([fake]); e.targets.remove(p); p.storage.bgs_bulai_sha_used = (p.storage.bgs_bulai_sha_used || 0) + 1; } } }
            else { // trick 唯一目标
                if (p.countExpansions("bgs_jia") <= source.countExpansions("bgs_jia")) { const ex = source.getExpansions("bgs_jia"); if (ex.length) { const { result } = await source.chooseBool("不来：弃1“假”否则锦囊无效"); if (result.bool) { await source.loseToDiscardpile([ex[0]]); } else { e.targets.remove(p); } } else { e.targets.remove(p); } }
            }
        }
    },
};

export default skills;
