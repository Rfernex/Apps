/* GRE General Test calendar dates; ETS permits a retake after 21 days. */
(function (root) {
  const TEST_DATE = '2026-11-29';
  const WAIT_DAYS = 21;
  function addDays(date, days) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return '';
    const time = Date.parse(date + 'T00:00:00Z');
    if (!Number.isFinite(time) || new Date(time).toISOString().slice(0,10) !== date) return '';
    return new Date(time + days * 86400000).toISOString().slice(0,10);
  }
  function correctSettings(settings = {}) {
    // One-time move of a saved earlier booking (27 or 28 November) to the current test date.
    if (settings.greDateRevision === '2026-11-29') return settings;
    return {...settings, greDateRevision:'2026-11-29',
      greDate:settings.greDate === undefined || settings.greDate === '2026-11-27' || settings.greDate === '2026-11-28' ? TEST_DATE : settings.greDate};
  }
  function plan(settings = {}) {
    const testDate = settings.greDate === undefined ? TEST_DATE : settings.greDate;
    const earliest = addDays(testDate, WAIT_DAYS);
    const selected = settings.greRetakeDate;
    // greRetakeOn is the on/off switch; older settings used an empty date to mean "off".
    const retakeOn = settings.greRetakeOn === undefined ? selected !== '' : Boolean(settings.greRetakeOn);
    const valid = Boolean(selected) && Boolean(addDays(selected,0)) && selected >= earliest;
    const retakeDate = !earliest || !retakeOn ? ''
      : valid ? selected
      : selected === undefined || settings.greRetakeOn === true ? earliest : '';
    return {testDate, earliest, retakeOn, retakeDate,
      scoreFrom:addDays(retakeDate,8), scoreTo:addDays(retakeDate,10)};
  }
  const api = {TEST_DATE, WAIT_DAYS, addDays, correctSettings, plan};
  root.GREPlanning = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
