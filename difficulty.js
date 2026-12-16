(() => {
  const limits = Object.freeze({
    initialSpeed:11, cap:24, acceleration:.013, reaction:.43, recovery:.24,
    laneWidth:2.45, lateralClearance:1.55, depth:.68,
    jumpClearance:.86, slideCeiling:1.38, standingHeight:1.94, slidingHeight:.78,
    mobileTravel:.40, turboReserve:1.25
  });
  const profiles = Object.freeze({
    normal:Object.freeze({ restEvery:8, padding:4.7, powerSpacing:1, challenge:0 }),
    ranked:Object.freeze({ restEvery:10, padding:2.6, powerSpacing:1.55, challenge:1 })
  });
  function profile(mode, division=0, version=2) {
    if(mode==='normal')return profiles.normal;
    const progression=Math.max(0,Math.min(21,division))/21;
    return { ...profiles.ranked, endurance:version>=2, challenge:1+progression, padding:profiles.ranked.padding-.85*progression };
  }
  window.boyberryDifficulty={ limits, profiles, profile };
})();
