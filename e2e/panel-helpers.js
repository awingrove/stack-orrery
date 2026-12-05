// DOCUMENTS: shared helper for the panel e2e specs (extracted by the R5a
// panel.spec.js split, the fault-console-helpers.js pattern): the
// btn-next-hop stepper the specs use to walk a trace hop by hop. No test
// lives in this file; the specs import this. Single-consumer helpers do
// not enter here — the req-method / url-input composer stays inline in its
// own spec (R5a §2 named negative).

export const stepHops = async (page, hops) => {
  for (let hop = 0; hop < hops; hop += 1) await page.getByTestId('btn-next-hop').click();
};
