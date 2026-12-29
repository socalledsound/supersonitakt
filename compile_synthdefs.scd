// Run this file in SuperCollider (Cmd+Return) to compile all SynthDefs
// into binary .scsyndef files for SuperSonic in public/synthdefs/
(
var rootDir = if(thisProcess.nowExecutingPath.notNil, {
    thisProcess.nowExecutingPath.dirname
}, {
    "/Users/ck/___my_supercollider_2027/digi clones/supersonitakt"
});
var outDir = rootDir +/+ "public/synthdefs";
var parentSynthFile = PathName(rootDir).parentPath +/+ "supertakt_Synthdefs.scd";

File.mkdir(outDir);

// Core sample & master SynthDefs
[
    SynthDef(\dtSampleMono, { |out = 0, revBus = 0, eqBus = 0, resBus = 0, delBus = 0, bufnum = 0,
        rate = 1, stretch = 1.0, startPos = 0, atk = 0.005, len = 1.0, rel = 0.05,
        lvl0 = 0.0, lvl1 = 1.0, lvl2 = 1.0, lvl3 = 0.0,
        amp = 0.8, revAmt = 0.0, eqAmt = 0.0, resAmt = 0.0, delAmt = 0.0|
        var env = EnvGen.ar(Env([lvl0, lvl1, lvl2, lvl3], [atk, len, rel], \lin), doneAction: 2);
        var frames = BufFrames.kr(bufnum);
        var dur = BufDur.kr(bufnum).max(0.01);
        var ptr = (Sweep.ar(0, (dur * stretch.max(0.05)).reciprocal) + startPos).clip(0.0, 1.0);
        var playSig = PlayBuf.ar(1, bufnum, BufRateScale.kr(bufnum) * rate, startPos: startPos * frames, doneAction: 0);
        var warpSig = Warp1.ar(1, bufnum, ptr, rate, 0.08, -1, 8, 0.05, 4);
        var sig = Select.ar((stretch - 1.0).abs > 0.005, [playSig, warpSig]);
        var outSig = (sig * env * amp) ! 2;
        Out.ar(out, outSig);
        Out.ar(revBus, outSig * revAmt);
        Out.ar(eqBus, outSig * eqAmt);
        Out.ar(resBus, outSig * resAmt);
        Out.ar(delBus, outSig * delAmt);
    }),
    SynthDef(\dtSampleStereo, { |out = 0, revBus = 0, eqBus = 0, resBus = 0, delBus = 0, bufnum = 0,
        rate = 1, stretch = 1.0, startPos = 0, atk = 0.005, len = 1.0, rel = 0.05,
        lvl0 = 0.0, lvl1 = 1.0, lvl2 = 1.0, lvl3 = 0.0,
        amp = 0.8, revAmt = 0.0, eqAmt = 0.0, resAmt = 0.0, delAmt = 0.0|
        var env = EnvGen.ar(Env([lvl0, lvl1, lvl2, lvl3], [atk, len, rel], \lin), doneAction: 2);
        var frames = BufFrames.kr(bufnum);
        var dur = BufDur.kr(bufnum).max(0.01);
        var ptr = (Sweep.ar(0, (dur * stretch.max(0.05)).reciprocal) + startPos).clip(0.0, 1.0);
        var playSig = PlayBuf.ar(2, bufnum, BufRateScale.kr(bufnum) * rate, startPos: startPos * frames, doneAction: 0);
        var warpSig = Warp1.ar(2, bufnum, ptr, rate, 0.08, -1, 8, 0.05, 4);
        var sig = Select.ar((stretch - 1.0).abs > 0.005, [playSig, warpSig]);
        var outSig = sig * env * amp;
        Out.ar(out, outSig);
        Out.ar(revBus, outSig * revAmt);
        Out.ar(eqBus, outSig * eqAmt);
        Out.ar(resBus, outSig * resAmt);
        Out.ar(delBus, outSig * delAmt);
    }),
    SynthDef(\dtMaster, { |inBus = 0, out = 0, vol = 0.8|
        var sig = In.ar(inBus, 2);
        Out.ar(out, sig * vol);
    })
].do { |def|
    def.writeDefFile(outDir);
};

// Also compile all FX & instrument SynthDefs from ../supertakt_Synthdefs.scd
if(File.exists(parentSynthFile)) {
    var instrSyms = thisProcess.interpreter.executeFile(parentSynthFile);
    var fxSyms = [
        \dtReverb, \dtEQ, \dtResEQ, \dtDelay,
        \delayFx, \dubFx, \dubSnareFx, \ambientDrumFx,
        \ambientPadFx, \gantzReverb, \sun_fx, \glowFx2
    ];
    (fxSyms ++ instrSyms).do { |sym|
        var desc = SynthDescLib.global[sym];
        if(desc.notNil && { desc.def.notNil }) {
            desc.def.writeDefFile(outDir);
        };
    };
};

("Compiled .scsyndef files to: " ++ outDir).postln;
)
