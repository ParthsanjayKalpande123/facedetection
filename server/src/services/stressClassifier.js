const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

const summarizeSession = (timeline = []) => {
  if (!timeline.length) {
    return {
      dominantEmotion: "Neutral",
      finalAnxious: 0,
      finalConfused: 0,
      finalProud: 0,
      confidenceOverallAvg: 0,
      framesAnalyzed: 0,
      sessionDurationSec: 0,
    };
  }

  const total = timeline.length;
  const totals = timeline.reduce(
    (acc, point) => {
      acc.anxious += point.anxious || 0;
      acc.confused += point.confused || 0;
      acc.proud += point.proud || 0;
      acc.overall += point.overall || 0;
      const winner = ["Anxious", "Confused", "Proud"].reduce((best, key) => {
        const value = (point[key.toLowerCase()] || 0) * 100;
        return value > best.value ? { emotion: key, value } : best;
      }, { emotion: "Neutral", value: 0 });
      acc.counts[winner.emotion] = (acc.counts[winner.emotion] || 0) + 1;
      return acc;
    },
    { anxious: 0, confused: 0, proud: 0, overall: 0, counts: {} }
  );

  const dominantEmotion = Object.entries(totals.counts).sort((a, b) => b[1] - a[1])[0]?.[0] || "Neutral";
  const firstTs = new Date(timeline[0].timestamp || Date.now()).getTime();
  const lastTs = new Date(timeline[total - 1].timestamp || Date.now()).getTime();

  return {
    dominantEmotion,
    finalAnxious: clamp((totals.anxious / total) * 100, 0, 100),
    finalConfused: clamp((totals.confused / total) * 100, 0, 100),
    finalProud: clamp((totals.proud / total) * 100, 0, 100),
    confidenceOverallAvg: clamp(totals.overall / total, 0, 100),
    framesAnalyzed: total,
    sessionDurationSec: Math.max(0, Math.round((lastTs - firstTs) / 1000)),
  };
};

module.exports = { summarizeSession };
