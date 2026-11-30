const UNITS = {
  KG: 'kg',
  GRAM: 'gram',
  LITRE: 'litre',
  ML: 'ml',
  PIECE: 'piece',
  PACKET: 'packet',
  BOX: 'box'
};

const UNIT_LIST = Object.values(UNITS);

// Units that allow fractional quantities (e.g., 1.5 kg, 0.75 litre)
const FRACTIONAL_UNITS = [UNITS.KG, UNITS.GRAM, UNITS.LITRE, UNITS.ML];

module.exports = {
  UNITS,
  UNIT_LIST,
  FRACTIONAL_UNITS
};

