// The API deals in integer paise; the UI shows rupees.
export const toPaise = (rupees) => Math.round(parseFloat(rupees) * 100);
export const fmt = (paise) =>
  (paise / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: paise % 100 ? 2 : 0 });
