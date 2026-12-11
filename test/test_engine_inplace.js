/* dendry
 * http://github.com/idmillington/dendry
 *
 * MIT License
 */
/*jshint indent:2 */
(function () {
  "use strict";

  var should = require("should");
  /*jshint -W030 */

  var engine = require("../lib/engine");
  var contentParser = require("../lib/parsers/content");

  var compileContent = function (text, useParas) {
    var compiled;
    contentParser.compile(text, useParas !== false, function (err, result) {
      if (err) throw err;
      compiled = result;
    });
    return compiled;
  };

  // A UI that records every callback (name + arguments) it receives.
  var makeUi = function () {
    var ui = new engine.UserInterface();
    ui.calls = [];
    Object.keys(engine.UserInterface.prototype).forEach(function (name) {
      ui[name] = function () {
        ui.calls.push({
          name: name,
          args: Array.prototype.slice.call(arguments),
        });
      };
    });
    ui.names = function () {
      return ui.calls.map(function (call) {
        return call.name;
      });
    };
    ui.displayed = function () {
      return ui.calls
        .filter(function (call) {
          return call.name === "displayContent";
        })
        .map(function (call) {
          return call.args[0];
        });
    };
    return ui;
  };

  var makeGame = function () {
    return {
      scenes: {
        root: {
          id: "root",
          title: "Root",
          content: "Root content",
          newPage: true,
          signal: "sig",
          options: [
            { id: "@adv", title: "Advisor" },
            { id: "@quick", title: "Quick" },
            { id: "@locked", title: "Locked" },
          ],
        },
        locked: {
          id: "locked",
          title: "Locked",
          content: "Locked content",
          chooseIf: function (state, Q) {
            return !!Q.acted;
          },
        },
        adv: {
          id: "adv",
          title: compileContent("Advisor [+ count +]", false),
          isSpecial: true,
          newPage: true,
          signal: "sig",
          content: compileContent(
            "Advisor bio[? if acted: , acted?] [+ count +].",
          ),
          onArrival: [
            function (state, Q) {
              Q.advVisited = 1;
            },
          ],
          options: [
            { id: "@act", title: "Act" },
            { id: "@decide", title: "Decide" },
            { id: "@backSpecialScene", title: "Back" },
          ],
        },
        act: {
          id: "act",
          title: "Act",
          content: "Act result",
          onArrival: [
            function (state, Q) {
              Q.acted = 1;
              Q.count = (Q.count || 0) + 1;
            },
          ],
          options: [{ id: "@done", title: "Continue" }],
        },
        quick: {
          id: "quick",
          title: "Quick",
          isSpecial: true,
          newPage: true,
          content: "Quick result",
          onArrival: [
            function (state, Q) {
              Q.acted = 1;
            },
          ],
          options: [{ id: "@done", title: "Continue" }],
        },
        done: {
          id: "done",
          title: "Done",
          content: "Done text",
          onArrival: [
            function (state, Q) {
              Q.doneCount = (Q.doneCount || 0) + 1;
            },
          ],
          goTo: [{ id: "backSpecialScene" }],
        },
        decide: {
          id: "decide",
          title: "Decide",
          content: "Decide content",
          onArrival: [
            function (state, Q) {
              Q.deciding = 1;
            },
          ],
          options: [
            { id: "@a", title: "A" },
            { id: "@b", title: "B" },
          ],
        },
        a: { id: "a", title: "A", content: "A content" },
        empty: { id: "empty", title: "Empty" },
        b: { id: "b", title: "B", content: "B content" },
        broken: {
          id: "broken",
          title: "Broken",
          isSpecial: true,
          content: "Broken",
          onArrival: [
            function (state, Q) {
              Q.brokenRan = 1;
            },
          ],
          goTo: [{ id: "no-such-scene" }],
        },
        many: {
          id: "many",
          title: "Many",
          content: "Many",
          maxChoices: 1,
          options: [{ id: "@a" }, { id: "@b" }, { id: "@decide" }],
        },
        // A page a special scene can interrupt: it reacts to being left, is
        // visit-capped, and has a go-to that holds no target when displayed.
        event: {
          id: "event",
          title: "Event",
          content: "Event content",
          newPage: true,
          countVisitsMax: 5,
          onDeparture: [
            function (state, Q) {
              Q.departed = (Q.departed || 0) + 1;
            },
          ],
          goTo: [
            {
              id: "b",
              predicate: function (state, Q) {
                return !!Q.leave;
              },
            },
          ],
          options: [
            { id: "@a", title: "A" },
            { id: "@b", title: "B" },
          ],
        },
        leaver: {
          id: "leaver",
          title: "Leaver",
          isSpecial: true,
          newPage: true,
          content: "Leaver",
          onArrival: [
            function (state, Q) {
              Q.leave = 1;
            },
          ],
          options: [{ id: "@done", title: "Continue" }],
        },
        // A page that sets a jump point, and a special scene whose own pages
        // set another one (as a library or encyclopedia does on every page).
        host: {
          id: "host",
          title: "Host",
          content: "Host content",
          newPage: true,
          setJump: "resume",
          options: [{ id: "@hostchild", title: "On" }],
        },
        // A later page of host's subroutine: it sets no jump of its own, so
        // returning to it does not re-set host's jump on arrival.
        hostchild: {
          id: "hostchild",
          title: "Host child",
          content: "Host child",
          options: [{ id: "@lib", title: "Library" }],
        },
        // Like host, but its on-arrival moves the jump on after set-jump, so
        // the jump at departure differs from the page's own set-jump.
        host2: {
          id: "host2",
          title: "Host 2",
          content: "Host 2 content",
          newPage: true,
          setJump: "resume",
          onArrival: [
            function (state) {
              state.jumpSceneId = "resume2";
            },
          ],
          options: [{ id: "@lib", title: "Library" }],
        },
        resume: { id: "resume", title: "Resume", content: "Resumed" },
        resume2: { id: "resume2", title: "Resume 2", content: "Resumed 2" },
        lib: {
          id: "lib",
          title: "Library",
          isSpecial: true,
          newPage: true,
          content: "Library",
          setJump: "libpage",
          options: [
            { id: "@libpage", title: "Page" },
            { id: "@backSpecialScene", title: "Back" },
          ],
        },
        libpage: {
          id: "libpage",
          title: "Library page",
          content: "Library page",
          setJump: "libpage",
          options: [{ id: "@backSpecialScene", title: "Back" }],
        },
        // A non-special library page run in place (no is-special scene).
        libchild: {
          id: "libchild",
          title: "Library child",
          content: "Library child",
          setJump: "libpage",
          options: [{ id: "@done", title: "Continue" }],
        },
        backSpecialScene: {
          id: "backSpecialScene",
          content: { content: "", type: "paragraph" },
        },
      },
    };
  };

  var start = function (ui) {
    var dendryEngine = new engine.DendryEngine(ui || makeUi(), makeGame());
    dendryEngine._warnedNoGameLib = true;
    dendryEngine.beginGame([42]);
    return dendryEngine;
  };

  var json = function (value) {
    return JSON.parse(JSON.stringify(value));
  };

  describe("in-place scene API", function () {
    describe("describeScene", function () {
      it("returns title, content and choices of a scene", function () {
        var dendryEngine = start();
        dendryEngine.state.qualities.count = 3;
        var described = dendryEngine.describeScene("adv");
        described.id.should.equal("adv");
        described.title.should.equal("Advisor 3");
        described.content.should.eql([
          { type: "paragraph", content: "Advisor bio 3." },
        ]);
        described.choices
          .map(function (c) {
            return c.id;
          })
          .should.eql(["act", "decide", "backSpecialScene"]);
        described.choices.should.eql(
          dendryEngine._compileChoices(dendryEngine.game.scenes.adv),
        );
      });

      it("evaluates conditionals against the current state", function () {
        var dendryEngine = start();
        dendryEngine.state.qualities.acted = 1;
        dendryEngine
          .describeScene("adv")
          .content.should.eql([
            { type: "paragraph", content: "Advisor bio, acted 0." },
          ]);
      });

      it("returns content exactly as displayContent receives it", function () {
        var ui = makeUi();
        var dendryEngine = start(ui);
        var described = dendryEngine.describeScene("adv");
        ui.calls = [];
        dendryEngine.goToScene("adv");
        ui.displayed().should.eql([described.content]);
      });

      it("returns [] for no content and no choices", function () {
        var dendryEngine = start();
        var described = dendryEngine.describeScene("empty");
        described.title.should.equal("Empty");
        described.content.should.eql([]);
        // No options, and the current scene is the root: no Continue choice
        // (_compileChoices returns null).
        should(dendryEngine._compileChoices(dendryEngine.game.scenes.empty)).be
          .null;
        described.choices.should.eql([]);
      });

      it("has no side effects", function () {
        var ui = makeUi();
        var dendryEngine = start(ui);
        dendryEngine.state.qualities.count = 2;
        var stateBefore = json(dendryEngine.state);
        var rngBefore = dendryEngine.random.getState();
        var cacheBefore = dendryEngine.choiceCache;
        var cacheJson = json(cacheBefore);
        ui.calls = [];

        dendryEngine.describeScene("adv");
        dendryEngine.describeScene("act");
        // max-choices draws from the RNG in _compileChoices.
        dendryEngine.describeScene("many").choices.length.should.equal(1);

        ui.calls.should.eql([]);
        json(dendryEngine.state).should.eql(stateBefore);
        dendryEngine.random.getState().should.eql(rngBefore);
        dendryEngine.state.sceneId.should.equal("root");
        (dendryEngine.choiceCache === cacheBefore).should.be.true;
        json(dendryEngine.choiceCache).should.eql(cacheJson);
        should(dendryEngine.state.qualities.advVisited).be.undefined;
        should(dendryEngine.state.visits.adv).be.undefined;
      });

      it("throws on an unknown scene", function () {
        var dendryEngine = start();
        (function () {
          dendryEngine.describeScene("nope");
        }).should.throw(/unknown scene/);
      });
    });

    describe("runInPlace", function () {
      it("completes a special scene round trip in place", function () {
        var ui = makeUi();
        var dendryEngine = start(ui);
        ui.calls = [];
        var result = dendryEngine.runInPlace("quick", {
          followSingleChoice: true,
        });

        result.completed.should.be.true;
        result.sceneId.should.equal("root");
        result.content.should.eql([
          [{ type: "paragraph", content: "Quick result" }],
          [{ type: "paragraph", content: "Done text" }],
        ]);
        dendryEngine.state.qualities.acted.should.equal(1);
        dendryEngine.state.qualities.doneCount.should.equal(1);
        should(dendryEngine.state.prevSpecialSceneId).be.null;

        // The UI only saw the restore of the origin page, bracketed once.
        ui.names()[0].should.equal("beginOutput");
        ui.names()[ui.names().length - 1].should.equal("endOutput");
        ui.names()
          .filter(function (n) {
            return n === "beginOutput";
          })
          .length.should.equal(1);
        ui.displayed().should.eql([
          [{ type: "paragraph", content: "Root content" }],
        ]);
        // Origin choices were recompiled: locked is now choosable.
        var shown = ui.calls.filter(function (c) {
          return c.name === "displayChoices";
        });
        shown.length.should.equal(1);
        shown[0].args[0][2].id.should.equal("locked");
        shown[0].args[0][2].canChoose.should.be.true;
        dendryEngine.choiceCache[2].canChoose.should.be.true;
        // The restore's own signals are delivered, the run's are not.
        ui.calls
          .filter(function (c) {
            return c.name === "signal";
          })
          .map(function (c) {
            return c.args[0].event;
          })
          .should.eql(["scene-arrival", "scene-display"]);
      });

      it("runs a non-special child of a special scene and returns", function () {
        var ui = makeUi();
        var dendryEngine = start(ui);
        ui.calls = [];
        var result = dendryEngine.runInPlace("act", {
          followSingleChoice: true,
        });
        result.completed.should.be.true;
        result.sceneId.should.equal("root");
        result.content.should.eql([
          [{ type: "paragraph", content: "Act result" }],
          [{ type: "paragraph", content: "Done text" }],
        ]);
        dendryEngine.state.qualities.count.should.equal(1);
        should(dendryEngine.state.prevSpecialSceneId).be.null;
        ui.displayed().should.eql([
          [{ type: "paragraph", content: "Root content" }],
        ]);
        dendryEngine.choiceCache[2].canChoose.should.be.true;
        // A normal special scene round trip still works afterwards.
        dendryEngine.goToScene("adv");
        dendryEngine.state.prevSpecialSceneId.should.equal("root");
        dendryEngine.goToScene("backSpecialScene");
        dendryEngine.state.sceneId.should.equal("root");
      });

      it("without followSingleChoice stops at the first choice", function () {
        var ui = makeUi();
        var dendryEngine = start(ui);
        ui.calls = [];
        var result = dendryEngine.runInPlace("quick");
        result.completed.should.be.false;
        result.sceneId.should.equal("quick");
        result.content.should.eql([
          [{ type: "paragraph", content: "Quick result" }],
        ]);
        ui.displayed().should.eql(result.content);
        dendryEngine.state.prevSpecialSceneId.should.equal("root");
      });

      it("stops on a real decision and displays it normally", function () {
        var ui = makeUi();
        var dendryEngine = start(ui);
        ui.calls = [];
        var result = dendryEngine.runInPlace("decide", {
          followSingleChoice: true,
        });
        result.completed.should.be.false;
        result.sceneId.should.equal("decide");
        result.content.should.eql([
          [{ type: "paragraph", content: "Decide content" }],
        ]);
        dendryEngine.state.qualities.deciding.should.equal(1);

        // The UI got what a manual goToScene would have sent.
        var manualUi = makeUi();
        var manual = start(manualUi);
        manualUi.calls = [];
        manual._recordSpecialReturn();
        manual.goToScene("decide");
        json(ui.calls).should.eql(json(manualUi.calls));
        dendryEngine.choiceCache
          .map(function (c) {
            return c.id;
          })
          .should.eql(["a", "b"]);
        json(dendryEngine.choiceCache).should.eql(json(manual.choiceCache));
        dendryEngine.choose(0);
        dendryEngine.state.sceneId.should.equal("a");
      });

      it("ends incomplete when the step bound is reached", function () {
        var ui = makeUi();
        var dendryEngine = start(ui);
        ui.calls = [];
        var result = dendryEngine.runInPlace("quick", {
          followSingleChoice: true,
          maxSteps: 0,
        });
        result.completed.should.be.false;
        result.sceneId.should.equal("quick");
      });

      it("throws when already inside a special scene", function () {
        var ui = makeUi();
        var dendryEngine = start(ui);
        dendryEngine.goToScene("adv");
        var stateBefore = json(dendryEngine.state);
        ui.calls = [];
        (function () {
          dendryEngine.runInPlace("act");
        }).should.throw(/already inside a special scene/);
        ui.calls.should.eql([]);
        json(dendryEngine.state).should.eql(stateBefore);
      });

      it("switches capture off when the run throws", function () {
        var ui = makeUi();
        var dendryEngine = start(ui);
        ui.calls = [];
        (function () {
          dendryEngine.runInPlace("broken");
        }).should.throw();
        (dendryEngine.ui === ui).should.be.true;
        dendryEngine.state.qualities.brokenRan.should.equal(1);
        ui.calls.should.eql([]);
        // Normal navigation reaches the real UI again.
        dendryEngine.goToScene("a");
        ui.displayed().length.should.be.above(0);
      });

      it("leaves the same saveable state as manual navigation", function () {
        var run = start();
        run.runInPlace("quick", { followSingleChoice: true });
        var manual = start();
        manual.goToScene("quick");
        manual.choose(0);
        json(run.getExportableState()).should.eql(
          json(manual.getExportableState()),
        );

        // Through the advisor page: runInPlace('act') never enters the
        // advisor, so its on-arrival does not run and the last new-page scene
        // left is the origin, not the advisor.
        var run2 = start();
        run2.runInPlace("act", { followSingleChoice: true });
        var manual2 = start();
        manual2.goToScene("adv");
        manual2.goToScene("act");
        manual2.choose(0);
        var expected = json(manual2.getExportableState());
        delete expected.qualities.advVisited;
        expected.prevTopSceneId.should.equal("adv");
        expected.prevTopSceneId = "root";
        json(run2.getExportableState()).should.eql(expected);

        // And the saved state loads and plays.
        var loaded = start();
        loaded.setState(json(run.getExportableState()));
        loaded.state.sceneId.should.equal("root");
        loaded.choiceCache[2].canChoose.should.be.true;
      });
    });

    describe("existing special scene behaviour", function () {
      it("keeps the UI callback sequence of a round trip", function () {
        var ui = makeUi();
        var dendryEngine = start(ui);
        ui.calls = [];
        dendryEngine.goToScene("adv");
        dendryEngine.goToScene("backSpecialScene");
        ui.names().should.eql([
          // goToScene('adv')
          "beginOutput",
          "signal", // scene-departure root
          "signal", // scene-arrival adv
          "signal", // scene-display adv
          "newPage",
          "setStyle",
          "removeChoices",
          "displayContent",
          "displayChoices",
          "endOutput",
          // goToScene('backSpecialScene')
          "beginOutput",
          "signal", // scene-departure adv
          "signal", // scene-arrival root
          "signal", // scene-display root
          "newPage",
          "displayContent",
          "setStyle",
          "removeChoices",
          "setBg",
          "setSprites",
          "displayChoices",
          "endOutput",
        ]);
        ui.calls
          .filter(function (c) {
            return c.name === "signal";
          })
          .map(function (c) {
            return c.args[0].event + ":" + c.args[0].id;
          })
          .should.eql([
            "scene-departure:root",
            "scene-arrival:adv",
            "scene-display:adv",
            "scene-departure:adv",
            "scene-arrival:root",
            "scene-display:root",
          ]);
        ui.displayed().should.eql([
          [{ type: "paragraph", content: "Advisor bio 0." }],
          [{ type: "paragraph", content: "Root content" }],
        ]);
        dendryEngine.state.sceneId.should.equal("root");
        should(dendryEngine.state.prevSpecialSceneId).be.null;
        dendryEngine.state.qualities.advVisited.should.equal(1);
      });
    });

    // The page a special scene interrupts is kept, not left: it is left only
    // when the player really moves on from it, and coming back to it is not a
    // new arrival.
    describe("special scene return point", function () {
      var atEvent = function () {
        var dendryEngine = start();
        dendryEngine.goToScene("event");
        dendryEngine.state.visits.event.should.equal(1);
        return dendryEngine;
      };
      var roundTrips = {
        "a special scene": function (dendryEngine) {
          dendryEngine.goToScene("adv");
          dendryEngine.goToScene("backSpecialScene");
        },
        runInPlace: function (dendryEngine) {
          dendryEngine.runInPlace("act", { followSingleChoice: true }).completed
            .should.be.true;
        },
      };

      Object.keys(roundTrips).forEach(function (name) {
        it(
          "runs the origin on-departure only when it is really left (" +
            name +
            ")",
          function () {
            var dendryEngine = atEvent();
            roundTrips[name](dendryEngine);
            dendryEngine.state.sceneId.should.equal("event");
            should(dendryEngine.state.qualities.departed).be.undefined;
            dendryEngine.choose(0);
            dendryEngine.state.qualities.departed.should.equal(1);
          },
        );

        it(
          "does not count another visit to the origin (" + name + ")",
          function () {
            var dendryEngine = atEvent();
            roundTrips[name](dendryEngine);
            dendryEngine.state.visits.event.should.equal(1);
          },
        );
      });

      it("does not re-run the origin go-to on return", function () {
        var dendryEngine = atEvent();
        dendryEngine.goToScene("leaver");
        dendryEngine.choose(0);
        dendryEngine.state.sceneId.should.equal("event");
        dendryEngine.state.qualities.leave.should.equal(1);
        dendryEngine.choiceCache
          .map(function (c) {
            return c.id;
          })
          .should.eql(["a", "b"]);
      });

      it("does not re-run the origin go-to after runInPlace", function () {
        var dendryEngine = atEvent();
        var result = dendryEngine.runInPlace("leaver", {
          followSingleChoice: true,
        });
        result.completed.should.be.true;
        dendryEngine.state.sceneId.should.equal("event");
      });
    });

    // A special scene's own set-jump must not leak out of it: coming back
    // through backSpecialScene puts the jump point back as it was on leaving.
    describe("special scene jump point", function () {
      // On hostchild, inside host's subroutine (jump: resume).
      var atHost = function () {
        var dendryEngine = start();
        dendryEngine.goToScene("host");
        dendryEngine.goToScene("hostchild");
        dendryEngine.state.jumpSceneId.should.equal("resume");
        return dendryEngine;
      };

      it("restores the jump of the page a special scene interrupts", function () {
        var dendryEngine = atHost();
        dendryEngine.goToScene("lib");
        dendryEngine.goToScene("libpage");
        dendryEngine.state.jumpSceneId.should.equal("libpage");
        dendryEngine.goToScene("backSpecialScene");
        dendryEngine.state.sceneId.should.equal("hostchild");
        dendryEngine.state.jumpSceneId.should.equal("resume");
        dendryEngine.goToScene("jumpScene");
        dendryEngine.state.sceneId.should.equal("resume");
      });

      it("restores a jump that was not set (null)", function () {
        var dendryEngine = start();
        should(dendryEngine.state.jumpSceneId).be.null;
        dendryEngine.goToScene("lib");
        dendryEngine.state.jumpSceneId.should.equal("libpage");
        dendryEngine.goToScene("backSpecialScene");
        dendryEngine.state.sceneId.should.equal("root");
        should(dendryEngine.state.jumpSceneId).be.null;
      });

      it("restores the jump at departure over the page's own set-jump", function () {
        var dendryEngine = start();
        dendryEngine.goToScene("host2");
        dendryEngine.state.jumpSceneId.should.equal("resume2");
        dendryEngine.goToScene("lib");
        dendryEngine.goToScene("backSpecialScene");
        dendryEngine.state.sceneId.should.equal("host2");
        dendryEngine.state.jumpSceneId.should.equal("resume2");
      });

      it("restores the jump after runInPlace of a non-special scene", function () {
        var dendryEngine = atHost();
        var result = dendryEngine.runInPlace("libchild", {
          followSingleChoice: true,
        });
        result.completed.should.be.true;
        dendryEngine.state.sceneId.should.equal("hostchild");
        dendryEngine.state.jumpSceneId.should.equal("resume");
      });

      it("restores the jump when the run stops inside and returns later", function () {
        var dendryEngine = atHost();
        var result = dendryEngine.runInPlace("libchild");
        result.completed.should.be.false;
        dendryEngine.state.jumpSceneId.should.equal("libpage");
        dendryEngine.choose(0);
        dendryEngine.state.sceneId.should.equal("hostchild");
        dendryEngine.state.jumpSceneId.should.equal("resume");
      });

      it("restores the jump after runInPlace of a special scene", function () {
        var dendryEngine = atHost();
        dendryEngine.runInPlace("lib").completed.should.be.false;
        dendryEngine.state.jumpSceneId.should.equal("libpage");
        dendryEngine.goToScene("backSpecialScene");
        dendryEngine.state.jumpSceneId.should.equal("resume");
      });

      it("keeps the saved jump through a save and load", function () {
        var dendryEngine = atHost();
        dendryEngine.goToScene("lib");
        var loaded = start();
        loaded.setState(json(dendryEngine.getExportableState()));
        loaded.state.jumpSceneId.should.equal("libpage");
        loaded.goToScene("backSpecialScene");
        loaded.state.sceneId.should.equal("hostchild");
        loaded.state.jumpSceneId.should.equal("resume");
      });

      it("leaves the jump alone for a save without a saved jump", function () {
        var dendryEngine = atHost();
        dendryEngine.goToScene("lib");
        // A save made inside the special scene by an engine that did not
        // record the jump: today's behaviour (the special scene's jump stays).
        var saved = json(dendryEngine.getExportableState());
        delete saved.tempJumpSceneId;
        var loaded = start();
        loaded.setState(saved);
        loaded.goToScene("backSpecialScene");
        loaded.state.sceneId.should.equal("hostchild");
        loaded.state.jumpSceneId.should.equal("libpage");
      });
    });
  });
})();
